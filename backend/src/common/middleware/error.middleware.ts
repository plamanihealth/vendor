import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';

import { config } from '../../config/env';
import { AppError } from '../errors/AppError';

interface ErrorResponseBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function buildErrorBody(
  code: string,
  message: string,
  details?: unknown
): ErrorResponseBody {
  return {
    success: false,
    error: details !== undefined ? { code, message, details } : { code, message },
  };
}

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res
      .status(err.statusCode)
      .json(buildErrorBody(err.code, err.message, err.details));
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json(
      buildErrorBody(
        'VALIDATION_ERROR',
        'Request validation failed',
        err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }))
      )
    );
    return;
  }

  if (err instanceof jwt.TokenExpiredError) {
    res.status(401).json(buildErrorBody('TOKEN_EXPIRED', 'Access token has expired'));
    return;
  }

  if (err instanceof jwt.JsonWebTokenError) {
    res.status(401).json(buildErrorBody('INVALID_TOKEN', 'Invalid access token'));
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res
        .status(409)
        .json(buildErrorBody('CONFLICT', 'Unique constraint violation', err.meta));
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json(buildErrorBody('NOT_FOUND', 'Requested record was not found'));
      return;
    }
    if (err.code === 'P2003') {
      res
        .status(400)
        .json(buildErrorBody('INVALID_REFERENCE', 'Referenced entity does not exist'));
      return;
    }
  }

  const fallbackMessage =
    config.isProd || config.nodeEnv === 'production'
      ? 'Internal server error'
      : err instanceof Error
        ? err.message
        : 'Unexpected internal error';

  if (config.nodeEnv !== 'test') {
    console.error('[ErrorMiddleware]', err);
  }

  res.status(500).json(buildErrorBody('INTERNAL_SERVER_ERROR', fallbackMessage));
}
