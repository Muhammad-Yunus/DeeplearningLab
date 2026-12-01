import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { Server as SocketIOServer } from 'socket.io';
import swaggerUi from 'swagger-ui-express';
import { createApiRouter } from './server/routes.ts';
import { openApiSpec } from './server/swagger.ts';
import { verifySessionToken } from './server/auth.ts';
import { ensureDatabaseSchema } from './server/db/index.ts';

async function startServer() {
  try {
    await ensureDatabaseSchema();
  } catch (err: any) {
    console.warn('Initial database schema check deferred:', err?.message || err);
  }

  const app = express();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    },
  });

  // Authenticate Socket.IO connections cleanly via Bearer JWT
  io.use((socket, next) => {
    const token =
      (typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '') ||
      (typeof socket.handshake.headers.authorization === 'string'
        ? socket.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
        : '');

    if (!token) {
      return next(new Error('Socket authentication required'));
    }
    const user = verifySessionToken(token);
    if (!user) {
      return next(new Error('Invalid session token'));
    }
    (socket as any).user = user;
    next();
  });

  io.on('connection', (socket) => {
    const user = (socket as any).user;
    if (user?.id) {
      socket.join(`user:${user.id}`);
    }

    socket.on('project:join', (projectId: string) => {
      if (typeof projectId === 'string' && projectId.trim()) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on('project:leave', (projectId: string) => {
      if (typeof projectId === 'string' && projectId.trim()) {
        socket.leave(`project:${projectId}`);
      }
    });
  });

  app.use(express.json({ limit: '25mb' }));

  // Swagger OpenAPI documentation
  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
    customSiteTitle: 'Deep Learning Lab — API & Ingest Docs',
  }));

  // API Routes
  app.use('/api', createApiRouter(io));

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Deep Learning Lab server running on http://0.0.0.0:${PORT}`);
    console.log(`Swagger UI available at http://0.0.0.0:${PORT}/api-docs`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Deep Learning Lab server:', err);
  process.exit(1);
});
