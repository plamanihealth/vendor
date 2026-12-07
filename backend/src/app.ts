import cors, { type CorsOptions } from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

import { ForbiddenError, NotFoundError } from './common/errors/AppError';
import { errorMiddleware } from './common/middleware/error.middleware';
import { config } from './config/env';
import { apiRouter, healthCheckHandler } from './routes';

function buildCorsOptions(): CorsOptions {
  return {
    origin(origin, callback) {
      // Allow native mobile clients, curl, and container healthchecks with no Origin header.
      if (!origin) {
        callback(null, true);
        return;
      }

      if (config.corsOrigins.includes('*')) {
        callback(null, true);
        return;
      }

      if (config.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      if (config.isDev && config.nodeEnv !== 'production') {
        callback(null, true);
        return;
      }

      callback(new ForbiddenError(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
}

export function createApp(): Express {
  const app = express();

  // Trust first reverse-proxy hop (Cloudflare -> Coolify Traefik/Caddy -> Express)
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: '2mb' }));

  // Unauthenticated, non-rate-limited container health endpoint
  app.get('/health', healthCheckHandler);

  const apiLimiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    limit: config.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health',
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again shortly.',
      },
    },
  });

  app.use('/api/v1', apiLimiter, apiRouter);

  app.use((req: Request, _res: Response, next: NextFunction): void => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorMiddleware);

  return app;
}
