import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';

export interface ValidationSchemas<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
> {
  body?: z.ZodType<TBody, z.ZodTypeDef, unknown>;
  query?: z.ZodType<TQuery, z.ZodTypeDef, unknown>;
  params?: z.ZodType<TParams, z.ZodTypeDef, unknown>;
}

export function validateMiddleware<
  TBody = unknown,
  TQuery = unknown,
  TParams = unknown,
>(schemas: ValidationSchemas<TBody, TQuery, TParams>): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const validated: NonNullable<Request['validated']> = {};

      if (schemas.body) {
        const parsedBody = schemas.body.parse(req.body);
        req.body = parsedBody;
        validated.body = parsedBody;
      }

      if (schemas.query) {
        validated.query = schemas.query.parse(req.query);
      }

      if (schemas.params) {
        validated.params = schemas.params.parse(req.params);
      }

      req.validated = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
}
