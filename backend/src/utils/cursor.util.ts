import { z } from 'zod';

import { BadRequestError } from '../common/errors/AppError';

export interface KeysetCursor {
  timestamp: Date;
  id: string;
}

export interface StringKeysetCursor {
  sortKey: string;
  id: string;
}

const cursorPayloadSchema = z.object({
  ts: z.string().datetime(),
  id: z.string().uuid(),
});

const stringCursorPayloadSchema = z.object({
  k: z.string(),
  id: z.string().uuid(),
});

/**
 * Encodes a composite `(timestamp, id)` keyset cursor into an opaque Base64url string.
 */
export function encodeCursor(timestamp: Date, id: string): string {
  const payload = JSON.stringify({
    ts: timestamp.toISOString(),
    id,
  });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

/**
 * Encodes a composite `(sortKey, id)` alphabetical keyset cursor into Base64url.
 */
export function encodeStringCursor(sortKey: string, id: string): string {
  return Buffer.from(JSON.stringify({ k: sortKey, id }), 'utf8').toString('base64url');
}

/**
 * Decodes and validates a Base64url keyset cursor back into `(timestamp, id)`.
 */
export function decodeCursor(cursor: string): KeysetCursor {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsedJson: unknown = JSON.parse(raw);
    const validated = cursorPayloadSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new BadRequestError('Invalid pagination cursor');
    }
    return {
      timestamp: new Date(validated.data.ts),
      id: validated.data.id,
    };
  } catch (error) {
    if (error instanceof BadRequestError) {
      throw error;
    }
    throw new BadRequestError('Invalid pagination cursor');
  }
}

/**
 * Decodes a Base64url alphabetical `(sortKey, id)` cursor.
 */
export function decodeStringCursor(cursor: string): StringKeysetCursor {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsedJson: unknown = JSON.parse(raw);
    const validated = stringCursorPayloadSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new BadRequestError('Invalid pagination cursor');
    }
    return {
      sortKey: validated.data.k,
      id: validated.data.id,
    };
  } catch (error) {
    if (error instanceof BadRequestError) {
      throw error;
    }
    throw new BadRequestError('Invalid pagination cursor');
  }
}
