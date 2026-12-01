import {
  pgSchema,
  uuid,
  text,
  integer,
  boolean,
  real,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';
import type { GraphData, HyperParametersConfig } from '../../shared/graphTypes';

export const dllSchema = pgSchema('dll');

export interface DatasetPreprocessConfig {
  resizeW: number;
  resizeH: number;
  channels: number;
  normalizeMode: 'zero_one' | 'imagenet' | 'zscore';
  splitRatio: { train: number; val: number; test: number };
  shuffle: boolean;
  loadMode: 'batch' | 'memory';
  augmentations: {
    horizontalFlip: boolean;
    verticalFlip: boolean;
    rotationDeg: number;
    brightnessJitter: number;
    cutout: boolean;
  };
}

export interface BoundingBoxAnnotation {
  id: string;
  label: string;
  bbox: [number, number, number, number]; // [x, y, width, height] normalized 0..1
}

export interface TrainingMetricPoint {
  step: number;
  epoch: number;
  fold: number;
  loss: number;
  valLoss: number;
  avgLoss: number;
  accuracy: number;
  valAccuracy: number;
  avgAccuracy: number;
  samplesPerSec: number;
  secPerEpoch: number;
  cpuLoad: number;
  freeMemGb: number;
  tensorOps: number;
}

export interface CrossValidationReport {
  folds: Array<{
    fold: number;
    trainAcc: number;
    valAcc: number;
    valLoss: number;
    precision: number;
    recall: number;
    f1: number;
    mAP50?: number;
  }>;
  meanAcc: number;
  stdAcc: number;
  meanLoss: number;
  confusionMatrix: number[][];
  classLabels: string[];
  perClassMetrics: Array<{
    label: string;
    precision: number;
    recall: number;
    f1: number;
    support: number;
  }>;
  samplePredictions: Array<{
    recordId: string;
    filename: string;
    imageData: string;
    trueLabel: string;
    predLabel: string;
    confidence: number;
    bboxes?: BoundingBoxAnnotation[];
  }>;
}

export interface SerializedWeightsData {
  inputDim: number;
  inputShape: [number, number, number];
  classes: string[];
  taskType: 'classification' | 'object_detection' | 'segmentation';
  layers: Array<{
    name: string;
    type: string;
    inFeatures: number;
    outFeatures: number;
    weight?: number[][];
    bias?: number[];
  }>;
}

export const users = dllSchema.table('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('engineer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const apiKeys = dllSchema.table('api_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  keyPrefix: text('key_prefix').notNull(),
  keyHash: text('key_hash').notNull().unique(),
  scopes: jsonb('scopes').$type<string[]>().notNull().default(['ingest:write', 'ingest:read', 'inference:call']),
  lastUsedAt: timestamp('last_used_at'),
  revoked: boolean('revoked').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const datasets = dllSchema.table('datasets', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  taskType: text('task_type').notNull().default('classification'),
  description: text('description').notNull().default(''),
  classes: jsonb('classes').$type<string[]>().notNull().default([]),
  imageWidth: integer('image_width').notNull().default(28),
  imageHeight: integer('image_height').notNull().default(28),
  channels: integer('channels').notNull().default(1),
  preprocessingConfig: jsonb('preprocessing_config').$type<DatasetPreprocessConfig>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const datasetRecords = dllSchema.table('dataset_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  datasetId: uuid('dataset_id')
    .notNull()
    .references(() => datasets.id, { onDelete: 'cascade' }),
  externalId: text('external_id'),
  filename: text('filename').notNull(),
  imageData: text('image_data').notNull(),
  width: integer('width').notNull().default(28),
  height: integer('height').notNull().default(28),
  channels: integer('channels').notNull().default(1),
  label: text('label').notNull(),
  labelIndex: integer('label_index').notNull().default(0),
  annotations: jsonb('annotations').$type<BoundingBoxAnnotation[]>().notNull().default([]),
  split: text('split').notNull().default('train'),
  storageKey: text('storage_key'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projects = dllSchema.table('projects', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  taskType: text('task_type').notNull().default('classification'),
  datasetId: uuid('dataset_id').references(() => datasets.id, { onDelete: 'set null' }),
  isSample: boolean('is_sample').notNull().default(false),
  graphJson: jsonb('graph_json').$type<GraphData>().notNull(),
  hyperparams: jsonb('hyperparams').$type<HyperParametersConfig>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const trainingRuns = dllSchema.table('training_runs', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  runName: text('run_name').notNull(),
  strategy: text('strategy').notNull().default('standard'),
  status: text('status').notNull().default('queued'),
  currentEpoch: integer('current_epoch').notNull().default(0),
  totalEpochs: integer('total_epochs').notNull().default(10),
  bestEpoch: integer('best_epoch').notNull().default(0),
  bestValAccuracy: real('best_val_accuracy').notNull().default(0),
  bestValLoss: real('best_val_loss').notNull().default(999),
  elapsedSeconds: real('elapsed_seconds').notNull().default(0),
  hyperparamsSnapshot: jsonb('hyperparams_snapshot').$type<HyperParametersConfig>().notNull(),
  metricsHistory: jsonb('metrics_history').$type<TrainingMetricPoint[]>().notNull().default([]),
  cvReport: jsonb('cv_report').$type<CrossValidationReport | null>(),
  weightsData: jsonb('weights_data').$type<SerializedWeightsData | null>(),
  ptStorageKey: text('pt_storage_key'),
  onnxStorageKey: text('onnx_storage_key'),
  reportStorageKey: text('report_storage_key'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const deployments = dllSchema.table('deployments', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  trainingRunId: uuid('training_run_id')
    .notNull()
    .references(() => trainingRuns.id, { onDelete: 'cascade' }),
  serviceName: text('service_name').notNull().unique(),
  version: integer('version').notNull().default(1),
  activated: boolean('activated').notNull().default(true),
  targetType: text('target_type').notNull().default('this_instance'),
  remoteHost: text('remote_host'),
  remotePort: integer('remote_port'),
  endpointUrl: text('endpoint_url').notNull(),
  lastDeployedAt: timestamp('last_deployed_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const apiLogs = dllSchema.table('api_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  deploymentId: uuid('deployment_id').references(() => deployments.id, { onDelete: 'set null' }),
  serviceName: text('service_name'),
  logType: text('log_type').notNull().default('inference'),
  method: text('method').notNull(),
  path: text('path').notNull(),
  statusCode: integer('status_code').notNull(),
  latencyMs: real('latency_ms').notNull(),
  requestMeta: jsonb('request_meta').$type<Record<string, unknown>>().notNull().default({}),
  responseSummary: jsonb('response_summary').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
