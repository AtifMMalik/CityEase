import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import fs from 'fs';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { openApiSpec } from './config/openapi.js';
import { verifyMediaToken } from './utils/crypto.js';
import { getMediaFilePath, ensureUploadDir } from './middleware/upload.js';
import authRoutes from './routes/auth.js';
import reportRoutes from './routes/reports.js';
import alertRoutes from './routes/alerts.js';
import corridorRoutes from './routes/corridors.js';
import adminRoutes from './routes/admin.js';
import govApiRoutes from './routes/govApi.js';

export function createApp() {
  ensureUploadDir();
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false, // allow Swagger UI inline assets
    })
  );
  app.use(
    cors({
      origin: env.clientOrigin === '*' ? true : [env.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'cityease-api',
      city: env.cityCenter,
      timestamp: new Date().toISOString(),
    });
  });

  // Public app config (city center defaults)
  app.get('/api/config', (_req, res) => {
    res.json({
      cityCenter: env.cityCenter,
      emergencyNumber: '112',
    });
  });

  // Authorised, expiring media endpoint (never exposes raw uploads folder)
  app.get('/api/media/:filename', (req, res) => {
    const { filename } = req.params;
    const { token, exp } = req.query;
    if (!verifyMediaToken(filename, token, exp)) {
      return res.status(403).json({ error: 'Invalid or expired media link' });
    }
    try {
      const filePath = getMediaFilePath(filename);
      if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Media file not found' });
      return res.sendFile(filePath);
    } catch {
      return res.status(400).json({ error: 'Invalid media path' });
    }
  });

  // OpenAPI Docs
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Core API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/corridors', corridorRoutes);
  app.use('/api/admin', adminRoutes);

  // Integration API v1
  app.use('/api/v1/gov', govApiRoutes);

  // 404 handler (Express 5 safe)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // Error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('[API ERROR]', err.message);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File exceeds 25 MB limit.' });
    }
    return res.status(err.status || 400).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
