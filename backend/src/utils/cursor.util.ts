import { z } from 'zod';

import { BadRequestError } from '../common/errors/AppError';

export interface KeysetCursor {
  timestamp: Date;
  id: string;
}

const cursorPayloadSchema = z.object({
  ts: z.string().datetime(),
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
