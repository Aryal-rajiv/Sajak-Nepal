import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.ts';
import { logger } from './config/logger.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import { createRateLimits } from './middleware/rateLimit.ts';
import { apiRoutes } from './routes/index.ts';

/*
 * There is no CORS middleware on purpose: the website reaches the API through
 * its own origin (Vite proxy locally, a rewrite in production), so browsers
 * should refuse every other site.
 */
export function createApp() {
  const app = express();
  const limits = createRateLimits();
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(pinoHttp({ logger, genReqId: () => randomUUID() }));
  app.use(helmet());
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(limits.api);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api/v1', apiRoutes(limits));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
