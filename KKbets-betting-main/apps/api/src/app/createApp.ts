import * as express from 'express';
import * as cookieParser from 'cookie-parser';
import * as cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import * as passport from 'passport';
import * as path from 'path';
import * as fs from 'fs';

import './middleware/passport';
import appRouter from './routes';

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGINS || process.env.APP_URL || 'http://localhost:4200,http://localhost:3000,http://localhost:8080')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Content-Type',
        'Accept',
        'Authorization',
        'Cache-Control',
        'X-Idempotency-Key'
      ]
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(passport.initialize());

  // General API rate limit (generous for interactive dashboards, stricter on auth)
  if (process.env.NODE_ENV !== 'test') {
    app.use(
      '/api/auth',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 100,
        standardHeaders: true,
        legacyHeaders: false
      })
    );
  }

  app.use(appRouter);

  // Serve built frontend statically when present (single-container or Render/Heroku mode)
  const CLIENT_BUILD_PATH = path.join(__dirname, '../kkbets');
  if (fs.existsSync(path.join(CLIENT_BUILD_PATH, 'index.html'))) {
    app.use(express.static(CLIENT_BUILD_PATH));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(CLIENT_BUILD_PATH, 'index.html'));
    });
  }

  return app;
}
