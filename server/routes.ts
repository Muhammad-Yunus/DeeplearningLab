import { Router, type NextFunction, type Request, type Response } from 'express';
import os from 'node:os';
import { eq, and, desc, inArray, sql } from 'drizzle-orm';
import type { Server as SocketIOServer } from 'socket.io';
import { db, ensureDatabaseSchema, getSafeDbErrorMessage } from './db/index.ts';
import {
  users,
  apiKeys,
  datasets,
  datasetRecords,
  projects,
  trainingRuns,
  deployments,
  apiLogs,
  type DatasetPreprocessConfig,
  type BoundingBoxAnnotation,
} from './db/schema.ts';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  generateApiKeyPair,
  requireUserAuth,
  requireApiKeyAuth,
  verifySessionToken,
  hashApiKey,
  type AuthedRequest,
} from './auth.ts';
import {
  AUTOML_PRESETS,
  DEFAULT_HYPERPARAMS,
  inferGraphShapes,
  type GraphData,
  type HyperParametersConfig,
} from '../shared/graphTypes.ts';
import { runTrainingJob, requestStopTraining, runJsTorchInference } from './ml/torchEngine.ts';
import { exportToOnnxBuffer, exportToPtBuffer } from './ml/exporters.ts';
import {
  isRustFsConfigured,
  uploadToRustFs,
  downloadFromRustFs,
  listRustFsObjects,
  deleteFromRustFs,
  deletePrefixFromRustFs,
  checkRustFsHealth,
  getRustFsConfigSummary,
} from './storage/rustfs.ts';

function defaultPreprocessConfig(w = 28, h = 28, c = 1): DatasetPreprocessConfig {
  return {
    resizeW: w,
    resizeH: h,
    channels: c,
    normalizeMode: 'zero_one',
    splitRatio: { train: 80, val: 10, test: 10 },
    shuffle: true,
    loadMode: 'batch',
    augmentations: {
      horizontalFlip: false,
      verticalFlip: false,
      rotationDeg: 0,
      brightnessJitter: 0,
      cutout: false,
    },
  };
}

async function seedSampleProjectsForUser(userId: string) {
  const existing = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.userId, userId), eq(projects.isSample, true)))
    .limit(1);

  if (existing.length > 0) return;

  await db.insert(projects).values([
    {
      userId,
      name: 'MNIST Handwritten Digits Classifier',
      description: '28x28 grayscale handwritten digit classification CNN built with js-pytorch.',
      taskType: 'classification',
      isSample: true,
      graphJson: AUTOML_PRESETS.mnist_cnn.graph,
      hyperparams: DEFAULT_HYPERPARAMS,
    },
    {
      userId,
      name: 'CIFAR-10 - Object Recognition in Images',
      description: '32x32 RGB multi-class object recognition using WideResNet transfer learning.',
      taskType: 'classification',
      isSample: true,
      graphJson: AUTOML_PRESETS.wideresnet_cifar.graph,
      hyperparams: { ...DEFAULT_HYPERPARAMS, strategy: 'cosine_annealing', epochs: 12 },
    },
    {
      userId,
      name: 'YOLOv8-Tiny Multi-Object Detection',
      description: '64x64 RGB bounding-box object detection pipeline with CSPDarknet backbone.',
      taskType: 'object_detection',
      isSample: true,
      graphJson: AUTOML_PRESETS.yolo_detector.graph,
      hyperparams: {
        ...DEFAULT_HYPERPARAMS,
        lossFunction: 'detection_ciou',
        validationMetric: 'map50',
        epochs: 12,
      },
    },
  ]);
}

export function createApiRouter(io: SocketIOServer): Router {
  const router = Router();

  // Wrap async route handlers so Express 4 never crashes on unhandled promise rejections
  for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
    const original = router[method].bind(router);
    (router as any)[method] = (routePath: any, ...handlers: any[]) => {
      const wrapped = handlers.map((fn) =>
        typeof fn === 'function' && fn.length < 4
          ? (req: Request, res: Response, next: NextFunction) => {
              Promise.resolve(fn(req, res, next)).catch(next);
            }
          : fn
      );
      return original(routePath, ...wrapped);
    };
  }

  // ============================================================
  // 1. USER AUTHENTICATION (App Session Auth)
  // ============================================================
  router.get('/auth/status', async (_req, res) => {
    try {
      await ensureDatabaseSchema();
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(users);
      res.json({ hasUsers: count > 0 });
    } catch (err: any) {
      console.error('Auth status error:', err?.cause || err);
      res.status(500).json({ error: getSafeDbErrorMessage(err, 'Failed to check authentication status.') });
    }
  });

  router.post('/auth/register', async (req, res) => {
    try {
      await ensureDatabaseSchema();
      const { username, email, password } = req.body || {};
      if (
        typeof username !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        username.trim().length < 2 ||
        !email.includes('@') ||
        password.length < 6
      ) {
        res.status(400).json({ error: 'Valid username, email, and password (min 6 chars) required.' });
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      const cleanUsername = username.trim();

      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, cleanEmail))
        .limit(1);

      if (existing.length > 0) {
        res.status(409).json({ error: 'An account with that email already exists.' });
        return;
      }

      const existingUsername = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, cleanUsername))
        .limit(1);

      if (existingUsername.length > 0) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const [created] = await db
        .insert(users)
        .values({
          username: cleanUsername,
          email: cleanEmail,
          passwordHash,
          role: 'engineer',
        })
        .returning({
          id: users.id,
          username: users.username,
          email: users.email,
          role: users.role,
        });

      await seedSampleProjectsForUser(created.id);
      const token = signSessionToken(created);
      res.status(201).json({ token, user: created });
    } catch (err: any) {
      console.error('Auth register error:', err?.cause || err);
      res.status(500).json({ error: getSafeDbErrorMessage(err, 'Registration failed.') });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      await ensureDatabaseSchema();
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email/username and password are required.' });
        return;
      }
      const identifier = email.trim().toLowerCase();
      const [userRow] = await db
        .select()
        .from(users)
        .where(eq(users.email, identifier))
        .limit(1);

      const matchedRow =
        userRow ||
        (
          await db
            .select()
            .from(users)
            .where(eq(users.username, email.trim()))
            .limit(1)
        )[0];

      if (!matchedRow || !(await verifyPassword(password, matchedRow.passwordHash))) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      await seedSampleProjectsForUser(matchedRow.id);
      const user = {
        id: matchedRow.id,
        username: matchedRow.username,
        email: matchedRow.email,
        role: matchedRow.role,
      };
      const token = signSessionToken(user);
      res.json({ token, user });
    } catch (err: any) {
      console.error('Auth login error:', err?.cause || err);
      res.status(500).json({ error: getSafeDbErrorMessage(err, 'Login failed.') });
    }
  });

  router.get('/auth/me', requireUserAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  // ============================================================
  // 2. API KEYS MANAGEMENT (For External Data Ingest & Inference)
  // ============================================================
  router.get('/keys', requireUserAuth, async (req: AuthedRequest, res) => {
    const rows = await db
      .select({
        id: apiKeys.id,
        name: apiKeys.name,
        keyPrefix: apiKeys.keyPrefix,
        scopes: apiKeys.scopes,
        lastUsedAt: apiKeys.lastUsedAt,
        revoked: apiKeys.revoked,
        createdAt: apiKeys.createdAt,
      })
      .from(apiKeys)
      .where(eq(apiKeys.userId, req.user!.id))
      .orderBy(desc(apiKeys.createdAt));

    res.json({ keys: rows });
  });

  router.post('/keys', requireUserAuth, async (req: AuthedRequest, res) => {
    const name = typeof req.body?.name === 'string' && req.body.name.trim()
      ? req.body.name.trim()
      : 'External Pipeline Key';

    const { rawKey, prefix, hash } = generateApiKeyPair();
    const [created] = await db
      .insert(apiKeys)
      .values({
        userId: req.user!.id,
        name,
        keyPrefix: prefix,
        keyHash: hash,
        scopes: ['ingest:write', 'ingest:read', 'inference:call'],
      })
      .returning({
        id: apiKeys.id,
        name: apiKeys.name,
        keyPrefix: apiKeys.keyPrefix,
        scopes: apiKeys.scopes,
        revoked: apiKeys.revoked,
        createdAt: apiKeys.createdAt,
      });

    res.status(201).json({ key: created, rawKey });
  });

  router.delete('/keys/:id', requireUserAuth, async (req: AuthedRequest, res) => {
    const [updated] = await db
      .update(apiKeys)
      .set({ revoked: true })
      .where(and(eq(apiKeys.id, String(req.params.id)), eq(apiKeys.userId, req.user!.id)))
      .returning({ id: apiKeys.id });

    if (!updated) {
      res.status(404).json({ error: 'API key not found.' });
      return;
    }
    res.json({ revoked: true, id: updated.id });
  });

  // ============================================================
  // 3. EXTERNAL DATA INGEST API (Strictly API-Key Authenticated)
  // ============================================================
  router.post('/v1/ingest/datasets', requireApiKeyAuth, async (req: AuthedRequest, res) => {
    const t0 = performance.now();
    try {
      const {
        name,
        taskType = 'classification',
        description = '',
        classes = [],
        imageWidth = 28,
        imageHeight = 28,
        channels = 1,
      } = req.body || {};

      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Dataset name is required.' });
        return;
      }

      const cleanName = name.trim();
      const [existing] = await db
        .select()
        .from(datasets)
        .where(and(eq(datasets.userId, req.apiKey!.userId), eq(datasets.name, cleanName)))
        .limit(1);

      let dataset = existing;
      if (!dataset) {
        const w = Math.max(8, Math.min(512, Number(imageWidth) || 28));
        const h = Math.max(8, Math.min(512, Number(imageHeight) || 28));
        const c = Math.max(1, Math.min(3, Number(channels) || 1));
        const [created] = await db
          .insert(datasets)
          .values({
            userId: req.apiKey!.userId,
            name: cleanName,
            taskType: ['classification', 'object_detection', 'segmentation'].includes(taskType)
              ? taskType
              : 'classification',
            description: String(description || ''),
            classes: Array.isArray(classes) ? classes.map(String) : [],
            imageWidth: w,
            imageHeight: h,
            channels: c,
            preprocessingConfig: defaultPreprocessConfig(w, h, c),
          })
          .returning();
        dataset = created;
      }

      const latencyMs = Number((performance.now() - t0).toFixed(2));
      const [logRow] = await db
        .insert(apiLogs)
        .values({
          userId: req.apiKey!.userId,
          logType: 'ingest',
          method: 'POST',
          path: '/api/v1/ingest/datasets',
          statusCode: 200,
          latencyMs,
          requestMeta: { datasetName: cleanName, apiKeyPrefix: req.apiKey!.keyPrefix },
          responseSummary: { datasetId: dataset.id },
        })
        .returning();

      io.to(`user:${req.apiKey!.userId}`).emit('dataset:created', { dataset });
      io.to(`user:${req.apiKey!.userId}`).emit('api:log', { log: logRow });
      res.json({ dataset });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Dataset ingest failed.' });
    }
  });

  router.post('/v1/ingest/records', requireApiKeyAuth, async (req: AuthedRequest, res) => {
    const t0 = performance.now();
    try {
      const { datasetId, records } = req.body || {};
      if (typeof datasetId !== 'string' || !Array.isArray(records) || records.length === 0) {
        res.status(400).json({ error: 'datasetId and non-empty records array are required.' });
        return;
      }

      const [dataset] = await db
        .select()
        .from(datasets)
        .where(and(eq(datasets.id, datasetId), eq(datasets.userId, req.apiKey!.userId)))
        .limit(1);

      if (!dataset) {
        res.status(404).json({ error: 'Dataset not found for this API key owner.' });
        return;
      }

      const knownClasses = new Set<string>(dataset.classes || []);
      const batchSlice = records.slice(0, 500);
      const rowsToInsert = await Promise.all(
        batchSlice.map(async (r: any, i: number) => {
          const label = String(r.label ?? 'unknown');
          knownClasses.add(label);
          const classList = Array.from(knownClasses);
          const labelIndex =
            typeof r.labelIndex === 'number' ? r.labelIndex : Math.max(0, classList.indexOf(label));
          const filename = String(r.filename || `ingest_${Date.now()}_${i}.png`);
          const imageData = String(r.imageData || '');
          let storageKey: string | null = null;

          if (isRustFsConfigured() && imageData.startsWith('data:image/')) {
            const commaIdx = imageData.indexOf(',');
            if (commaIdx > -1) {
              try {
                const rawBuf = Buffer.from(imageData.slice(commaIdx + 1), 'base64');
                const safeFile = filename.replace(/[^a-zA-Z0-9._/-]/g, '_').replace(/^\/+/, '');
                const key = `users/${req.apiKey!.userId}/datasets/${dataset.id}/${Date.now()}_${i}_${safeFile.split('/').pop() || 'img.png'}`;
                const uploaded = await uploadToRustFs(key, rawBuf, 'image/png');
                storageKey = uploaded.key;
              } catch (err) {
                console.error('RustFS dataset upload error:', err);
              }
            }
          }

          return {
            datasetId: dataset.id,
            externalId: r.externalId ? String(r.externalId) : null,
            filename,
            imageData,
            width: Number(r.width) || dataset.imageWidth,
            height: Number(r.height) || dataset.imageHeight,
            channels: Number(r.channels) || dataset.channels,
            label,
            labelIndex,
            annotations: Array.isArray(r.annotations) ? (r.annotations as BoundingBoxAnnotation[]) : [],
            split: ['train', 'val', 'test'].includes(r.split) ? r.split : i % 10 === 0 ? 'test' : i % 5 === 0 ? 'val' : 'train',
            storageKey,
            metadata: typeof r.metadata === 'object' && r.metadata ? r.metadata : {},
          };
        })
      );

      const inserted = await db.insert(datasetRecords).values(rowsToInsert).returning();

      // Update dataset class catalog if new labels arrived
      const updatedClasses = Array.from(knownClasses);
      await db
        .update(datasets)
        .set({ classes: updatedClasses })
        .where(eq(datasets.id, dataset.id));

      const [{ totalCount }] = await db
        .select({ totalCount: sql<number>`count(*)::int` })
        .from(datasetRecords)
        .where(eq(datasetRecords.datasetId, dataset.id));

      const latencyMs = Number((performance.now() - t0).toFixed(2));
      const [logRow] = await db
        .insert(apiLogs)
        .values({
          userId: req.apiKey!.userId,
          logType: 'ingest',
          method: 'POST',
          path: '/api/v1/ingest/records',
          statusCode: 201,
          latencyMs,
          requestMeta: {
            datasetId: dataset.id,
            batchSize: inserted.length,
            apiKeyPrefix: req.apiKey!.keyPrefix,
          },
          responseSummary: { totalCount },
        })
        .returning();

      io.to(`user:${req.apiKey!.userId}`).emit('dataset:records_ingested', {
        datasetId: dataset.id,
        insertedCount: inserted.length,
        totalCount,
        classes: updatedClasses,
        latestRecords: inserted.slice(0, 12),
      });
      io.to(`user:${req.apiKey!.userId}`).emit('api:log', { log: logRow });

      res.status(201).json({
        ingestedCount: inserted.length,
        totalCount,
        classes: updatedClasses,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Record ingestion failed.' });
    }
  });

  router.get('/v1/ingest/datasets/:id/stats', requireApiKeyAuth, async (req: AuthedRequest, res) => {
    const [dataset] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.apiKey!.userId)))
      .limit(1);

    if (!dataset) {
      res.status(404).json({ error: 'Dataset not found.' });
      return;
    }

    const splitCounts = await db
      .select({
        split: datasetRecords.split,
        count: sql<number>`count(*)::int`,
      })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, dataset.id))
      .groupBy(datasetRecords.split);

    res.json({ dataset, splitCounts });
  });

  // ============================================================
  // 4. DATASETS, PREPROCESSING & ANNOTATIONS (App User Auth)
  // ============================================================
  router.get('/datasets', requireUserAuth, async (req: AuthedRequest, res) => {
    const rows = await db
      .select()
      .from(datasets)
      .where(eq(datasets.userId, req.user!.id))
      .orderBy(desc(datasets.createdAt));

    const counts = await db
      .select({
        datasetId: datasetRecords.datasetId,
        count: sql<number>`count(*)::int`,
      })
      .from(datasetRecords)
      .groupBy(datasetRecords.datasetId);

    const countMap = new Map(counts.map((c) => [c.datasetId, c.count]));
    res.json({
      datasets: rows.map((d) => ({
        ...d,
        recordCount: countMap.get(d.id) || 0,
      })),
    });
  });

  router.post('/datasets', requireUserAuth, async (req: AuthedRequest, res) => {
    const {
      name,
      taskType = 'classification',
      description = '',
      classes = [],
      imageWidth = 28,
      imageHeight = 28,
      channels = 1,
    } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Dataset name is required.' });
      return;
    }

    const w = Math.max(8, Math.min(512, Number(imageWidth) || 28));
    const h = Math.max(8, Math.min(512, Number(imageHeight) || 28));
    const c = Math.max(1, Math.min(3, Number(channels) || 1));

    const [created] = await db
      .insert(datasets)
      .values({
        userId: req.user!.id,
        name: name.trim(),
        taskType,
        description: String(description),
        classes: Array.isArray(classes) ? classes.map(String) : [],
        imageWidth: w,
        imageHeight: h,
        channels: c,
        preprocessingConfig: defaultPreprocessConfig(w, h, c),
      })
      .returning();

    res.status(201).json({ dataset: { ...created, recordCount: 0 } });
  });

  router.get('/datasets/:id/records', requireUserAuth, async (req: AuthedRequest, res) => {
    const [ds] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.user!.id)))
      .limit(1);

    if (!ds) {
      res.status(404).json({ error: 'Dataset not found.' });
      return;
    }

    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 60));
    const rows = await db
      .select()
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id))
      .orderBy(desc(datasetRecords.createdAt))
      .limit(limit);

    const [{ totalCount }] = await db
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id));

    res.json({ dataset: ds, records: rows, totalCount });
  });

  router.post('/datasets/:id/records/bulk-upload', requireUserAuth, async (req: AuthedRequest, res) => {
    const t0 = performance.now();
    try {
      const [dataset] = await db
        .select()
        .from(datasets)
        .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.user!.id)))
        .limit(1);

      if (!dataset) {
        res.status(404).json({ error: 'Dataset not found.' });
        return;
      }

      const incoming = Array.isArray(req.body?.records) ? req.body.records : [];
      if (incoming.length === 0) {
        res.status(400).json({ error: 'Select at least one image record to upload.' });
        return;
      }

      const batchSlice = incoming.slice(0, 100);
      const knownClasses = new Set<string>(dataset.classes || []);
      let rustfsUploadedCount = 0;

      const rowsToInsert = await Promise.all(
        batchSlice.map(async (r: any, i: number) => {
          const label = String(r?.label ?? 'unlabeled').trim() || 'unlabeled';
          knownClasses.add(label);
          const classList = Array.from(knownClasses);
          const labelIndex = Math.max(0, classList.indexOf(label));
          const rawFilename = String(r?.filename || `upload_${Date.now()}_${i}.png`);
          const baseName = rawFilename.split('/').pop() || rawFilename;
          const safeFile = baseName.replace(/[^a-zA-Z0-9._-]/g, '_');
          const imageData = String(r?.imageData || '');

          let storageKey: string | null = null;
          if (imageData.startsWith('data:image/')) {
            const commaIdx = imageData.indexOf(',');
            const header = commaIdx > -1 ? imageData.slice(0, commaIdx) : '';
            const mimeMatch = header.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/);
            const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
            if (commaIdx > -1 && isRustFsConfigured()) {
              const rawBuf = Buffer.from(imageData.slice(commaIdx + 1), 'base64');
              if (rawBuf.length > 10 * 1024 * 1024) {
                throw new Error(`File "${safeFile}" exceeds 10MB limit.`);
              }
              const key = `users/${req.user!.id}/datasets/${dataset.id}/${Date.now()}_${i}_${safeFile}`;
              const uploaded = await uploadToRustFs(key, rawBuf, mimeType);
              storageKey = uploaded.key;
              rustfsUploadedCount++;
            }
          }

          const split = ['train', 'val', 'test'].includes(r?.split)
            ? r.split
            : i % 10 === 0
              ? 'test'
              : i % 5 === 0
                ? 'val'
                : 'train';

          return {
            datasetId: dataset.id,
            externalId: r?.externalId ? String(r.externalId) : null,
            filename: safeFile,
            imageData,
            width: Number(r?.width) || dataset.imageWidth,
            height: Number(r?.height) || dataset.imageHeight,
            channels: Number(r?.channels) || dataset.channels,
            label,
            labelIndex,
            annotations: Array.isArray(r?.annotations) ? (r.annotations as BoundingBoxAnnotation[]) : [],
            split,
            storageKey,
            metadata: { source: 'bulk_ui_upload' },
          };
        })
      );

      const inserted = await db.insert(datasetRecords).values(rowsToInsert).returning();
      const updatedClasses = Array.from(knownClasses);

      await db
        .update(datasets)
        .set({ classes: updatedClasses })
        .where(eq(datasets.id, dataset.id));

      const [{ totalCount }] = await db
        .select({ totalCount: sql<number>`count(*)::int` })
        .from(datasetRecords)
        .where(eq(datasetRecords.datasetId, dataset.id));

      const latencyMs = Number((performance.now() - t0).toFixed(2));
      const [logRow] = await db
        .insert(apiLogs)
        .values({
          userId: req.user!.id,
          logType: 'ingest',
          method: 'POST',
          path: `/api/datasets/${dataset.id}/records/bulk-upload`,
          statusCode: 201,
          latencyMs,
          requestMeta: { datasetId: dataset.id, batchSize: inserted.length, rustfsUploadedCount },
          responseSummary: { totalCount },
        })
        .returning();

      io.to(`user:${req.user!.id}`).emit('dataset:records_ingested', {
        datasetId: dataset.id,
        insertedCount: inserted.length,
        totalCount,
        classes: updatedClasses,
        latestRecords: inserted.slice(0, 12),
      });
      io.to(`user:${req.user!.id}`).emit('api:log', { log: logRow });

      res.status(201).json({
        uploadedCount: inserted.length,
        rustfsUploadedCount,
        totalCount,
        classes: updatedClasses,
        records: inserted,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Bulk dataset upload failed.' });
    }
  });

  router.delete('/datasets/:id/records/:recordId', requireUserAuth, async (req: AuthedRequest, res) => {
    const [ds] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.user!.id)))
      .limit(1);

    if (!ds) {
      res.status(404).json({ error: 'Dataset not found.' });
      return;
    }

    const [rec] = await db
      .select()
      .from(datasetRecords)
      .where(and(eq(datasetRecords.id, String(req.params.recordId)), eq(datasetRecords.datasetId, ds.id)))
      .limit(1);

    if (!rec) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }

    if (rec.storageKey && isRustFsConfigured()) {
      try {
        await deleteFromRustFs(rec.storageKey);
      } catch (err) {
        console.error('RustFS record delete warning:', err);
      }
    }

    await db.delete(datasetRecords).where(eq(datasetRecords.id, rec.id));

    const [{ totalCount }] = await db
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id));

    const distinctRows = await db
      .select({ label: datasetRecords.label })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id))
      .groupBy(datasetRecords.label);
    const updatedClasses = distinctRows.map((r) => r.label).sort();
    await db.update(datasets).set({ classes: updatedClasses }).where(eq(datasets.id, ds.id));

    io.to(`user:${req.user!.id}`).emit('dataset:records_ingested', {
      datasetId: ds.id,
      insertedCount: 0,
      totalCount,
      classes: updatedClasses,
      latestRecords: [],
    });

    res.json({ deleted: true, id: rec.id, totalCount, classes: updatedClasses });
  });

  router.patch('/datasets/:id/records/:recordId', requireUserAuth, async (req: AuthedRequest, res) => {
    const [ds] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.user!.id)))
      .limit(1);

    if (!ds) {
      res.status(404).json({ error: 'Dataset not found.' });
      return;
    }

    const [rec] = await db
      .select()
      .from(datasetRecords)
      .where(and(eq(datasetRecords.id, String(req.params.recordId)), eq(datasetRecords.datasetId, ds.id)))
      .limit(1);

    if (!rec) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }

    const nextLabel =
      typeof req.body?.label === 'string' && req.body.label.trim()
        ? req.body.label.trim()
        : rec.label;
    const nextSplit = ['train', 'val', 'test'].includes(req.body?.split) ? req.body.split : rec.split;

    await db
      .update(datasetRecords)
      .set({ label: nextLabel, split: nextSplit })
      .where(eq(datasetRecords.id, rec.id));

    const distinctRows = await db
      .select({ label: datasetRecords.label })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id))
      .groupBy(datasetRecords.label);
    const updatedClasses = distinctRows.map((r) => r.label).sort();
    const labelIndex = Math.max(0, updatedClasses.indexOf(nextLabel));

    const [updated] = await db
      .update(datasetRecords)
      .set({ labelIndex })
      .where(eq(datasetRecords.id, rec.id))
      .returning();

    await db.update(datasets).set({ classes: updatedClasses }).where(eq(datasets.id, ds.id));

    const [{ totalCount }] = await db
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id));

    io.to(`user:${req.user!.id}`).emit('dataset:records_ingested', {
      datasetId: ds.id,
      insertedCount: 0,
      totalCount,
      classes: updatedClasses,
      latestRecords: [],
    });

    res.json({ record: updated, classes: updatedClasses, totalCount });
  });

  router.post('/datasets/:id/records/apply-labels', requireUserAuth, async (req: AuthedRequest, res) => {
    const [ds] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.user!.id)))
      .limit(1);

    if (!ds) {
      res.status(404).json({ error: 'Dataset not found.' });
      return;
    }

    const mappings = Array.isArray(req.body?.mappings) ? req.body.mappings : [];
    const fromLabel = typeof req.body?.fromLabel === 'string' ? req.body.fromLabel.trim() : '';
    const toLabel = typeof req.body?.toLabel === 'string' ? req.body.toLabel.trim() : '';
    let updatedCount = 0;

    if (fromLabel && toLabel) {
      const updatedRows = await db
        .update(datasetRecords)
        .set({ label: toLabel })
        .where(and(eq(datasetRecords.datasetId, ds.id), eq(datasetRecords.label, fromLabel)))
        .returning({ id: datasetRecords.id });
      updatedCount = updatedRows.length;
    } else if (mappings.length > 0) {
      // Load id + filename once for fast in-memory match (supports both exact filename and stem match)
      const existing = await db
        .select({ id: datasetRecords.id, filename: datasetRecords.filename })
        .from(datasetRecords)
        .where(eq(datasetRecords.datasetId, ds.id));

      const byExact = new Map<string, string[]>();
      const byStem = new Map<string, string[]>();
      for (const row of existing) {
        const lower = row.filename.toLowerCase();
        const stem = lower.replace(/\.[^.]+$/, '');
        if (!byExact.has(lower)) byExact.set(lower, []);
        byExact.get(lower)!.push(row.id);
        if (!byStem.has(stem)) byStem.set(stem, []);
        byStem.get(stem)!.push(row.id);
      }

      const groupedUpdates = new Map<string, { label: string; split?: string; ids: string[] }>();
      for (const m of mappings) {
        const rawFile = String(m?.filename ?? '').trim().split('/').pop() || '';
        const label = String(m?.label ?? '').trim();
        if (!rawFile || !label) continue;
        const lower = rawFile.toLowerCase();
        const stem = lower.replace(/\.[^.]+$/, '');
        const matchedIds = byExact.get(lower) || byStem.get(stem) || [];
        if (matchedIds.length === 0) continue;
        const split = ['train', 'val', 'test'].includes(m?.split) ? m.split : undefined;
        const groupKey = `${label}::${split || ''}`;
        if (!groupedUpdates.has(groupKey)) {
          groupedUpdates.set(groupKey, { label, split, ids: [] });
        }
        groupedUpdates.get(groupKey)!.ids.push(...matchedIds);
      }

      for (const group of groupedUpdates.values()) {
        for (let i = 0; i < group.ids.length; i += 500) {
          const chunkIds = group.ids.slice(i, i + 500);
          await db
            .update(datasetRecords)
            .set(group.split ? { label: group.label, split: group.split } : { label: group.label })
            .where(and(eq(datasetRecords.datasetId, ds.id), inArray(datasetRecords.id, chunkIds)));
          updatedCount += chunkIds.length;
        }
      }
    } else {
      res.status(400).json({ error: 'Provide either filename label mappings or fromLabel/toLabel.' });
      return;
    }

    const distinctRows = await db
      .select({ label: datasetRecords.label })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id))
      .groupBy(datasetRecords.label);
    const updatedClasses = distinctRows.map((r) => r.label).sort();

    // Sync labelIndex cleanly for each class
    for (let idx = 0; idx < updatedClasses.length; idx++) {
      await db
        .update(datasetRecords)
        .set({ labelIndex: idx })
        .where(and(eq(datasetRecords.datasetId, ds.id), eq(datasetRecords.label, updatedClasses[idx])));
    }

    await db.update(datasets).set({ classes: updatedClasses }).where(eq(datasets.id, ds.id));

    const [{ totalCount }] = await db
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(datasetRecords)
      .where(eq(datasetRecords.datasetId, ds.id));

    io.to(`user:${req.user!.id}`).emit('dataset:records_ingested', {
      datasetId: ds.id,
      insertedCount: 0,
      totalCount,
      classes: updatedClasses,
      latestRecords: [],
    });

    res.json({ updatedCount, classes: updatedClasses, totalCount });
  });

  router.delete('/datasets/:id/records', requireUserAuth, async (req: AuthedRequest, res) => {
    const [ds] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.user!.id)))
      .limit(1);

    if (!ds) {
      res.status(404).json({ error: 'Dataset not found.' });
      return;
    }

    let rustfsDeleted = 0;
    if (isRustFsConfigured()) {
      try {
        rustfsDeleted = await deletePrefixFromRustFs(`users/${req.user!.id}/datasets/${ds.id}/`);
      } catch (err) {
        console.error('RustFS prefix delete warning:', err);
      }
    }

    await db.delete(datasetRecords).where(eq(datasetRecords.datasetId, ds.id));
    await db.update(datasets).set({ classes: [] }).where(eq(datasets.id, ds.id));

    io.to(`user:${req.user!.id}`).emit('dataset:records_ingested', {
      datasetId: ds.id,
      insertedCount: 0,
      totalCount: 0,
      classes: [],
      latestRecords: [],
    });

    res.json({ deleted: true, rustfsDeleted, totalCount: 0, classes: [] });
  });

  router.put('/datasets/:id/preprocessing', requireUserAuth, async (req: AuthedRequest, res) => {
    const { preprocessingConfig, applySplit } = req.body || {};
    const [ds] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, String(req.params.id)), eq(datasets.userId, req.user!.id)))
      .limit(1);

    if (!ds) {
      res.status(404).json({ error: 'Dataset not found.' });
      return;
    }

    const nextConfig: DatasetPreprocessConfig = {
      ...ds.preprocessingConfig,
      ...(preprocessingConfig || {}),
    };

    const [updated] = await db
      .update(datasets)
      .set({
        preprocessingConfig: nextConfig,
        imageWidth: nextConfig.resizeW,
        imageHeight: nextConfig.resizeH,
        channels: nextConfig.channels,
      })
      .where(eq(datasets.id, ds.id))
      .returning();

    if (applySplit && nextConfig.splitRatio) {
      const allRecs = await db
        .select({ id: datasetRecords.id })
        .from(datasetRecords)
        .where(eq(datasetRecords.datasetId, ds.id));

      const ids = allRecs.map((r) => r.id);
      if (nextConfig.shuffle) {
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
      }
      const trainCut = Math.floor((ids.length * nextConfig.splitRatio.train) / 100);
      const valCut = trainCut + Math.floor((ids.length * nextConfig.splitRatio.val) / 100);
      const trainIds = ids.slice(0, trainCut);
      const valIds = ids.slice(trainCut, valCut);
      const testIds = ids.slice(valCut);

      if (trainIds.length) {
        await db.update(datasetRecords).set({ split: 'train' }).where(inArray(datasetRecords.id, trainIds));
      }
      if (valIds.length) {
        await db.update(datasetRecords).set({ split: 'val' }).where(inArray(datasetRecords.id, valIds));
      }
      if (testIds.length) {
        await db.update(datasetRecords).set({ split: 'test' }).where(inArray(datasetRecords.id, testIds));
      }
    }

    res.json({ dataset: updated });
  });

  router.put('/records/:id/annotations', requireUserAuth, async (req: AuthedRequest, res) => {
    const { label, annotations, split } = req.body || {};
    const [rec] = await db
      .select()
      .from(datasetRecords)
      .where(eq(datasetRecords.id, String(req.params.id)))
      .limit(1);

    if (!rec) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }

    const [ds] = await db
      .select()
      .from(datasets)
      .where(and(eq(datasets.id, rec.datasetId), eq(datasets.userId, req.user!.id)))
      .limit(1);

    if (!ds) {
      res.status(403).json({ error: 'Not authorized to annotate this record.' });
      return;
    }

    const nextClasses = new Set(ds.classes || []);
    if (typeof label === 'string' && label.trim()) nextClasses.add(label.trim());
    if (Array.isArray(annotations)) {
      for (const a of annotations) {
        if (a?.label) nextClasses.add(String(a.label));
      }
    }
    const classArr = Array.from(nextClasses);
    const nextLabel = typeof label === 'string' && label.trim() ? label.trim() : rec.label;
    const nextLabelIdx = Math.max(0, classArr.indexOf(nextLabel));

    const [updated] = await db
      .update(datasetRecords)
      .set({
        label: nextLabel,
        labelIndex: nextLabelIdx,
        annotations: Array.isArray(annotations) ? annotations : rec.annotations,
        split: ['train', 'val', 'test'].includes(split) ? split : rec.split,
      })
      .where(eq(datasetRecords.id, rec.id))
      .returning();

    await db.update(datasets).set({ classes: classArr }).where(eq(datasets.id, ds.id));

    res.json({ record: updated, classes: classArr });
  });

  // ============================================================
  // 5. PROJECTS & NEURAL NETWORK GRAPH BUILDER
  // ============================================================
  router.get('/projects', requireUserAuth, async (req: AuthedRequest, res) => {
    const rows = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, req.user!.id))
      .orderBy(desc(projects.updatedAt));
    res.json({ projects: rows });
  });

  router.post('/projects', requireUserAuth, async (req: AuthedRequest, res) => {
    const {
      name,
      description = '',
      taskType = 'classification',
      datasetId = null,
      presetKey = 'mnist_cnn',
    } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Project name is required.' });
      return;
    }

    const preset = AUTOML_PRESETS[presetKey] || AUTOML_PRESETS.mnist_cnn;
    const [created] = await db
      .insert(projects)
      .values({
        userId: req.user!.id,
        name: name.trim(),
        description: String(description),
        taskType: taskType === 'object_detection' ? 'object_detection' : 'classification',
        datasetId: datasetId || null,
        isSample: false,
        graphJson: preset.graph,
        hyperparams: DEFAULT_HYPERPARAMS,
      })
      .returning();

    res.status(201).json({ project: created });
  });

  router.post('/projects/:id/clone', requireUserAuth, async (req: AuthedRequest, res) => {
    const [src] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, String(req.params.id)), eq(projects.userId, req.user!.id)))
      .limit(1);

    if (!src) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const [cloned] = await db
      .insert(projects)
      .values({
        userId: req.user!.id,
        name: `${src.name} (Copy)`,
        description: src.description,
        taskType: src.taskType,
        datasetId: src.datasetId,
        isSample: false,
        graphJson: src.graphJson,
        hyperparams: src.hyperparams,
      })
      .returning();

    res.status(201).json({ project: cloned });
  });

  router.put('/projects/:id', requireUserAuth, async (req: AuthedRequest, res) => {
    const { name, datasetId, graphJson, hyperparams } = req.body || {};
    const [existing] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, String(req.params.id)), eq(projects.userId, req.user!.id)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const [updated] = await db
      .update(projects)
      .set({
        name: typeof name === 'string' && name.trim() ? name.trim() : existing.name,
        datasetId: datasetId !== undefined ? datasetId : existing.datasetId,
        graphJson: graphJson ? (graphJson as GraphData) : existing.graphJson,
        hyperparams: hyperparams ? (hyperparams as HyperParametersConfig) : existing.hyperparams,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, existing.id))
      .returning();

    io.to(`project:${updated.id}`).emit('project:graph_updated', {
      projectId: updated.id,
      graphJson: updated.graphJson,
      hyperparams: updated.hyperparams,
      datasetId: updated.datasetId,
    });

    res.json({ project: updated });
  });

  router.delete('/projects/:id', requireUserAuth, async (req: AuthedRequest, res) => {
    const [deleted] = await db
      .delete(projects)
      .where(and(eq(projects.id, String(req.params.id)), eq(projects.userId, req.user!.id)))
      .returning({ id: projects.id });

    if (!deleted) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ deleted: true, id: deleted.id });
  });

  // ============================================================
  // 6. TRAINING RUNS, TELEMETRY, COMPARISON & EXPORT (.pt / .onnx)
  // ============================================================
  router.get('/projects/:id/training-runs', requireUserAuth, async (req: AuthedRequest, res) => {
    const rows = await db
      .select({
        id: trainingRuns.id,
        projectId: trainingRuns.projectId,
        runName: trainingRuns.runName,
        strategy: trainingRuns.strategy,
        status: trainingRuns.status,
        currentEpoch: trainingRuns.currentEpoch,
        totalEpochs: trainingRuns.totalEpochs,
        bestEpoch: trainingRuns.bestEpoch,
        bestValAccuracy: trainingRuns.bestValAccuracy,
        bestValLoss: trainingRuns.bestValLoss,
        elapsedSeconds: trainingRuns.elapsedSeconds,
        hyperparamsSnapshot: trainingRuns.hyperparamsSnapshot,
        metricsHistory: trainingRuns.metricsHistory,
        cvReport: trainingRuns.cvReport,
        hasWeights: sql<boolean>`(${trainingRuns.weightsData} IS NOT NULL)`,
        ptStorageKey: trainingRuns.ptStorageKey,
        onnxStorageKey: trainingRuns.onnxStorageKey,
        reportStorageKey: trainingRuns.reportStorageKey,
        createdAt: trainingRuns.createdAt,
        completedAt: trainingRuns.completedAt,
      })
      .from(trainingRuns)
      .where(and(eq(trainingRuns.projectId, String(req.params.id)), eq(trainingRuns.userId, req.user!.id)))
      .orderBy(desc(trainingRuns.createdAt));

    res.json({ runs: rows });
  });

  router.post('/projects/:id/train', requireUserAuth, async (req: AuthedRequest, res) => {
    try {
      const [project] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, String(req.params.id)), eq(projects.userId, req.user!.id)))
        .limit(1);

      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      if (!project.datasetId) {
        res.status(400).json({ error: 'Please assign an ingested Dataset in the Data tab before training.' });
        return;
      }

      const [dataset] = await db
        .select()
        .from(datasets)
        .where(eq(datasets.id, project.datasetId))
        .limit(1);

      if (!dataset) {
        res.status(400).json({ error: 'Assigned dataset no longer exists.' });
        return;
      }

      const recs = await db
        .select()
        .from(datasetRecords)
        .where(eq(datasetRecords.datasetId, dataset.id))
        .limit(800);

      if (recs.length < 4) {
        res.status(400).json({
          error: `Dataset "${dataset.name}" currently has ${recs.length} records. Ingest at least 4 records via the External Ingest API first.`,
        });
        return;
      }

      const validation = inferGraphShapes(project.graphJson);
      if (!validation.valid) {
        res.status(400).json({
          error: `Model graph has validation errors: ${validation.errors[0] || 'Check connections'}`,
        });
        return;
      }

      const runName =
        typeof req.body?.runName === 'string' && req.body.runName.trim()
          ? req.body.runName.trim()
          : `Run_${Date.now().toString().slice(-4)}`;

      const [run] = await db
        .insert(trainingRuns)
        .values({
          projectId: project.id,
          userId: req.user!.id,
          runName,
          strategy: project.hyperparams.strategy,
          status: 'queued',
          totalEpochs: project.hyperparams.epochs,
          hyperparamsSnapshot: project.hyperparams,
          metricsHistory: [],
        })
        .returning();

      // Launch background js-pytorch training job asynchronously
      setImmediate(() => {
        runTrainingJob({
          runId: run.id,
          projectId: project.id,
          userId: req.user!.id,
          runName: run.runName,
          graph: project.graphJson,
          hyperparams: project.hyperparams,
          datasetPreprocess: dataset.preprocessingConfig,
          taskType: project.taskType as any,
          classes: dataset.classes,
          rawRecords: recs.map((r) => ({
            id: r.id,
            filename: r.filename,
            imageData: r.imageData,
            label: r.label,
            labelIndex: r.labelIndex,
            annotations: r.annotations,
            split: r.split,
          })),
          io,
        }).catch((err) => console.error('Training job error:', err));
      });

      res.status(202).json({ run });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Could not start training.' });
    }
  });

  router.post('/training-runs/:id/stop', requireUserAuth, async (req: AuthedRequest, res) => {
    const [run] = await db
      .select({ id: trainingRuns.id })
      .from(trainingRuns)
      .where(and(eq(trainingRuns.id, String(req.params.id)), eq(trainingRuns.userId, req.user!.id)))
      .limit(1);

    if (!run) {
      res.status(404).json({ error: 'Training run not found.' });
      return;
    }

    requestStopTraining(run.id);
    res.json({ stopping: true, runId: run.id });
  });

  router.get('/training-runs/:id/export/pt', requireUserAuth, async (req: AuthedRequest, res) => {
    const [run] = await db
      .select()
      .from(trainingRuns)
      .where(and(eq(trainingRuns.id, String(req.params.id)), eq(trainingRuns.userId, req.user!.id)))
      .limit(1);

    if (!run || !run.weightsData) {
      res.status(404).json({ error: 'Trained weights not available for this run.' });
      return;
    }

    let buf: Buffer;
    if (run.ptStorageKey && isRustFsConfigured()) {
      try {
        buf = (await downloadFromRustFs(run.ptStorageKey)).buffer;
      } catch {
        buf = exportToPtBuffer(run.weightsData, run.runName);
      }
    } else {
      buf = exportToPtBuffer(run.weightsData, run.runName);
    }

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${run.runName}.pt"`);
    res.send(buf);
  });

  router.get('/training-runs/:id/export/onnx', requireUserAuth, async (req: AuthedRequest, res) => {
    const [run] = await db
      .select()
      .from(trainingRuns)
      .where(and(eq(trainingRuns.id, String(req.params.id)), eq(trainingRuns.userId, req.user!.id)))
      .limit(1);

    if (!run || !run.weightsData) {
      res.status(404).json({ error: 'Trained weights not available for this run.' });
      return;
    }

    let buf: Buffer;
    if (run.onnxStorageKey && isRustFsConfigured()) {
      try {
        buf = (await downloadFromRustFs(run.onnxStorageKey)).buffer;
      } catch {
        buf = exportToOnnxBuffer(run.weightsData, run.runName);
      }
    } else {
      buf = exportToOnnxBuffer(run.weightsData, run.runName);
    }

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${run.runName}.onnx"`);
    res.send(buf);
  });

  // ============================================================
  // 7. INFERENCE (Form & Dataset) + DEPLOYMENTS + LOGGING
  // ============================================================
  router.post('/inference/run', requireUserAuth, async (req: AuthedRequest, res) => {
    const t0 = performance.now();
    try {
      const { trainingRunId, imageData, datasetId, limit = 12 } = req.body || {};
      const [run] = await db
        .select()
        .from(trainingRuns)
        .where(and(eq(trainingRuns.id, String(trainingRunId)), eq(trainingRuns.userId, req.user!.id)))
        .limit(1);

      if (!run || !run.weightsData) {
        res.status(404).json({ error: 'Trained weights not found for the selected run.' });
        return;
      }

      if (typeof imageData === 'string' && imageData.length > 0) {
        const result = runJsTorchInference(run.weightsData, imageData);
        const [logRow] = await db
          .insert(apiLogs)
          .values({
            userId: req.user!.id,
            serviceName: run.runName,
            logType: 'inference',
            method: 'POST',
            path: '/api/inference/run',
            statusCode: 200,
            latencyMs: result.latencyMs,
            requestMeta: { mode: 'form_inference', runId: run.id },
            responseSummary: { predictedLabel: result.predictedLabel, confidence: result.confidence },
          })
          .returning();

        io.to(`user:${req.user!.id}`).emit('api:log', { log: logRow });
        res.json({ result });
        return;
      }

      if (typeof datasetId === 'string') {
        const recs = await db
          .select()
          .from(datasetRecords)
          .where(eq(datasetRecords.datasetId, datasetId))
          .limit(Math.min(50, Number(limit) || 12));

        const predictions = recs.map((r) => {
          const pred = runJsTorchInference(run.weightsData!, r.imageData);
          return {
            recordId: r.id,
            filename: r.filename,
            imageData: r.imageData,
            trueLabel: r.label,
            ...pred,
          };
        });

        const correct = predictions.filter((p) => p.predictedLabel === p.trueLabel).length;
        const accuracy = predictions.length > 0 ? Number((correct / predictions.length).toFixed(4)) : 0;
        const latencyMs = Number((performance.now() - t0).toFixed(2));

        const [logRow] = await db
          .insert(apiLogs)
          .values({
            userId: req.user!.id,
            serviceName: run.runName,
            logType: 'inference',
            method: 'POST',
            path: '/api/inference/run',
            statusCode: 200,
            latencyMs,
            requestMeta: { mode: 'dataset_inference', count: predictions.length },
            responseSummary: { accuracy },
          })
          .returning();

        io.to(`user:${req.user!.id}`).emit('api:log', { log: logRow });
        res.json({ predictions, accuracy });
        return;
      }

      res.status(400).json({ error: 'Provide either imageData or datasetId.' });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Inference error.' });
    }
  });

  router.get('/deployments', requireUserAuth, async (req: AuthedRequest, res) => {
    const rows = await db
      .select()
      .from(deployments)
      .where(eq(deployments.userId, req.user!.id))
      .orderBy(desc(deployments.lastDeployedAt));
    res.json({ deployments: rows });
  });

  router.post('/deployments', requireUserAuth, async (req: AuthedRequest, res) => {
    const {
      projectId,
      trainingRunId,
      serviceName,
      targetType = 'this_instance',
      remoteHost = null,
      remotePort = null,
    } = req.body || {};

    if (!projectId || !trainingRunId || typeof serviceName !== 'string' || !serviceName.trim()) {
      res.status(400).json({ error: 'projectId, trainingRunId, and serviceName are required.' });
      return;
    }

    const cleanName = serviceName.trim().replace(/\s+/g, '-');
    const [run] = await db
      .select({ id: trainingRuns.id, weightsData: trainingRuns.weightsData })
      .from(trainingRuns)
      .where(and(eq(trainingRuns.id, String(trainingRunId)), eq(trainingRuns.userId, req.user!.id)))
      .limit(1);

    if (!run || !run.weightsData) {
      res.status(400).json({ error: 'Selected training run has no trained weights.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(deployments)
      .where(eq(deployments.serviceName, cleanName))
      .limit(1);

    const hostUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/$/, '')
      : `http://${req.headers.host || 'localhost:3000'}`;

    const endpointUrl =
      targetType === 'remote_instance' && remoteHost
        ? `http://${remoteHost}:${remotePort || 9901}/models/${cleanName}/v1/predict`
        : `${hostUrl}/api/v1/models/${cleanName}/predict`;

    if (existing) {
      if (existing.userId !== req.user!.id) {
        res.status(409).json({ error: 'Service name already reserved by another account.' });
        return;
      }
      const [updated] = await db
        .update(deployments)
        .set({
          trainingRunId,
          version: existing.version + 1,
          activated: true,
          targetType,
          remoteHost,
          remotePort: remotePort ? Number(remotePort) : null,
          endpointUrl,
          lastDeployedAt: new Date(),
        })
        .where(eq(deployments.id, existing.id))
        .returning();
      res.json({ deployment: updated });
      return;
    }

    const [created] = await db
      .insert(deployments)
      .values({
        userId: req.user!.id,
        projectId,
        trainingRunId,
        serviceName: cleanName,
        version: 1,
        activated: true,
        targetType,
        remoteHost,
        remotePort: remotePort ? Number(remotePort) : null,
        endpointUrl,
      })
      .returning();

    res.status(201).json({ deployment: created });
  });

  router.patch('/deployments/:id/toggle', requireUserAuth, async (req: AuthedRequest, res) => {
    const [dep] = await db
      .select()
      .from(deployments)
      .where(and(eq(deployments.id, String(req.params.id)), eq(deployments.userId, req.user!.id)))
      .limit(1);

    if (!dep) {
      res.status(404).json({ error: 'Deployment not found.' });
      return;
    }

    const [updated] = await db
      .update(deployments)
      .set({ activated: !dep.activated })
      .where(eq(deployments.id, dep.id))
      .returning();

    res.json({ deployment: updated });
  });

  router.delete('/deployments', requireUserAuth, async (req: AuthedRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    if (ids.length === 0) {
      res.status(400).json({ error: 'Provide deployment ids to delete.' });
      return;
    }
    await db
      .delete(deployments)
      .where(and(inArray(deployments.id, ids), eq(deployments.userId, req.user!.id)));
    res.json({ deletedCount: ids.length });
  });

  // Live Serving Endpoint (Accepts either X-API-Key or User Bearer Token)
  router.post('/v1/models/:serviceName/predict', async (req: AuthedRequest, res: Response) => {
    const t0 = performance.now();
    try {
      let callerUserId: string | null = null;
      const apiKeyHeader = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
      const authHeader = req.headers.authorization || '';

      if (apiKeyHeader) {
        const [k] = await db
          .select()
          .from(apiKeys)
          .where(and(eq(apiKeys.keyHash, hashApiKey(apiKeyHeader)), eq(apiKeys.revoked, false)))
          .limit(1);
        if (!k) {
          res.status(403).json({ error: 'Invalid API key.' });
          return;
        }
        callerUserId = k.userId;
      } else if (authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        if (token.startsWith('dll_')) {
          const [k] = await db
            .select()
            .from(apiKeys)
            .where(and(eq(apiKeys.keyHash, hashApiKey(token)), eq(apiKeys.revoked, false)))
            .limit(1);
          if (!k) {
            res.status(403).json({ error: 'Invalid API key.' });
            return;
          }
          callerUserId = k.userId;
        } else {
          const user = verifySessionToken(token);
          if (!user) {
            res.status(401).json({ error: 'Invalid Bearer token.' });
            return;
          }
          callerUserId = user.id;
        }
      } else {
        res.status(401).json({ error: 'Provide X-API-Key or Authorization Bearer token.' });
        return;
      }

      const serviceName = String(req.params.serviceName);
      const [dep] = await db
        .select()
        .from(deployments)
        .where(and(eq(deployments.serviceName, serviceName), eq(deployments.userId, callerUserId)))
        .limit(1);

      if (!dep || !dep.activated) {
        res.status(404).json({ error: 'Deployed service not found or currently deactivated.' });
        return;
      }

      const [run] = await db
        .select()
        .from(trainingRuns)
        .where(eq(trainingRuns.id, dep.trainingRunId))
        .limit(1);

      if (!run || !run.weightsData) {
        res.status(500).json({ error: 'Model weights unavailable.' });
        return;
      }

      const { imageData } = req.body || {};
      if (typeof imageData !== 'string' || !imageData) {
        res.status(400).json({ error: 'imageData (base64 PNG) is required.' });
        return;
      }

      const prediction = runJsTorchInference(run.weightsData, imageData);
      const [logRow] = await db
        .insert(apiLogs)
        .values({
          userId: dep.userId,
          deploymentId: dep.id,
          serviceName: dep.serviceName,
          logType: 'inference',
          method: 'POST',
          path: `/api/v1/models/${serviceName}/predict`,
          statusCode: 200,
          latencyMs: prediction.latencyMs,
          requestMeta: { version: dep.version },
          responseSummary: {
            predictedLabel: prediction.predictedLabel,
            confidence: prediction.confidence,
          },
        })
        .returning();

      io.to(`user:${dep.userId}`).emit('api:log', { log: logRow });
      res.json({
        serviceName: dep.serviceName,
        version: dep.version,
        ...prediction,
      });
    } catch (err: any) {
      const latencyMs = Number((performance.now() - t0).toFixed(2));
      res.status(500).json({ error: err?.message || 'Prediction failed.', latencyMs });
    }
  });

  // ============================================================
  // 8. API LOGS, ANALYTICS & COMPUTE ENVIRONMENT TELEMETRY
  // ============================================================
  router.get('/analytics/logs', requireUserAuth, async (req: AuthedRequest, res) => {
    const logs = await db
      .select()
      .from(apiLogs)
      .where(eq(apiLogs.userId, req.user!.id))
      .orderBy(desc(apiLogs.createdAt))
      .limit(120);

    const totalRequests = logs.length;
    const inferenceRequests = logs.filter((l) => l.logType === 'inference').length;
    const ingestRequests = logs.filter((l) => l.logType === 'ingest').length;
    const avgLatencyMs =
      totalRequests > 0
        ? Number((logs.reduce((acc, l) => acc + l.latencyMs, 0) / totalRequests).toFixed(2))
        : 0;
    const successRate =
      totalRequests > 0
        ? Number(((logs.filter((l) => l.statusCode < 400).length / totalRequests) * 100).toFixed(1))
        : 100;

    res.json({
      logs,
      summary: { totalRequests, inferenceRequests, ingestRequests, avgLatencyMs, successRate },
    });
  });

  // ============================================================
  // 9. RUSTFS OBJECT STORAGE API (Datasets, Models, Files)
  // ============================================================
  router.get('/storage/objects', requireUserAuth, async (req: AuthedRequest, res) => {
    try {
      const prefix = `users/${req.user!.id}/`;
      const objects = isRustFsConfigured() ? await listRustFsObjects(prefix) : [];
      res.json({
        storage: getRustFsConfigSummary(),
        objects: objects.map((o) => ({
          ...o,
          relativePath: o.key.startsWith(prefix) ? o.key.slice(prefix.length) : o.key,
        })),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to list RustFS objects.' });
    }
  });

  router.post('/storage/upload', requireUserAuth, async (req: AuthedRequest, res) => {
    try {
      const { filename, contentBase64, contentType = 'application/octet-stream', folder = 'files' } = req.body || {};
      if (typeof filename !== 'string' || !filename.trim() || typeof contentBase64 !== 'string') {
        res.status(400).json({ error: 'filename and contentBase64 are required.' });
        return;
      }
      const cleanFolder = String(folder).replace(/[^a-zA-Z0-9_-]/g, '') || 'files';
      const cleanName = filename.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
      const key = `users/${req.user!.id}/${cleanFolder}/${cleanName}`;
      const rawBase64 = contentBase64.includes(',') ? contentBase64.split(',')[1] : contentBase64;
      const buf = Buffer.from(rawBase64, 'base64');
      const uploaded = await uploadToRustFs(key, buf, String(contentType));
      res.status(201).json({ object: uploaded });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'RustFS upload failed.' });
    }
  });

  router.get('/storage/download', requireUserAuth, async (req: AuthedRequest, res) => {
    try {
      const key = typeof req.query.key === 'string' ? req.query.key : '';
      const expectedPrefix = `users/${req.user!.id}/`;
      if (!key || !key.startsWith(expectedPrefix) || key.includes('..')) {
        res.status(403).json({ error: 'Access denied to storage object.' });
        return;
      }
      const { buffer, contentType } = await downloadFromRustFs(key);
      const rawName = key.split('/').pop() || 'artifact.bin';
      const filename = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err: any) {
      res.status(404).json({ error: err?.message || 'Object not found in RustFS.' });
    }
  });

  router.delete('/storage/object', requireUserAuth, async (req: AuthedRequest, res) => {
    try {
      const key = typeof req.body?.key === 'string' ? req.body.key : '';
      const expectedPrefix = `users/${req.user!.id}/`;
      if (!key || !key.startsWith(expectedPrefix) || key.includes('..')) {
        res.status(403).json({ error: 'Access denied to storage object.' });
        return;
      }
      await deleteFromRustFs(key);
      res.json({ deleted: true, key });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to delete object from RustFS.' });
    }
  });

  router.get('/environment/status', requireUserAuth, async (_req, res) => {
    const cpus = os.cpus();
    const rustfs = await checkRustFsHealth();
    res.json({
      runtime: 'js-pytorch v0.7.2 + Node.js ' + process.version,
      cpuModel: cpus[0]?.model || 'x86_64 Compute Node',
      cpuCores: cpus.length,
      loadAvg1m: Number((os.loadavg()[0] || 0).toFixed(2)),
      totalMemoryGb: Number((os.totalmem() / (1024 * 1024 * 1024)).toFixed(2)),
      freeMemoryGb: Number((os.freemem() / (1024 * 1024 * 1024)).toFixed(2)),
      uptimeSeconds: Math.floor(os.uptime()),
      databaseEngine: 'PostgreSQL 17 + Drizzle ORM',
      realtimeTransport: 'Socket.IO WebSocket',
      objectStorage: rustfs.connected
        ? `RustFS Connected (${rustfs.bucket} @ ${rustfs.endpoint})`
        : `RustFS Offline (${rustfs.error || 'unconfigured'})`,
    });
  });

  router.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API route error:', err?.cause || err);
    if (res.headersSent) return;
    res.status(500).json({ error: getSafeDbErrorMessage(err, 'Internal server error.') });
  });

  return router;
}
