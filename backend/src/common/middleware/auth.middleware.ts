import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

import { config } from '../../config/env';
import { UnauthorizedError } from '../errors/AppError';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

const jwtPayloadSchema = z.object({
  userId: z.string().uuid(),
});

export function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing or invalid Authorization header'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (token.length === 0) {
    next(new UnauthorizedError('Missing bearer token'));
    return;
  }

  try {
    const decoded: unknown = jwt.verify(token, config.jwtSecret);
    const parsed = jwtPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
      next(new UnauthorizedError('Invalid token payload'));
      return;
    }

    req.userId = parsed.data.userId;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireUserId(req: Request): string {
  if (!req.userId) {
    throw new UnauthorizedError('Authenticated user ID missing on request');
  }
  return req.userId;
}
