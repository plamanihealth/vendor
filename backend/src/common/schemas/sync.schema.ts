import { z } from 'zod';

import type { KeysetCursor } from '../../utils/cursor.util';

export const uuidSchema = z.string().uuid();
export const isoDateTimeSchema = z.string().datetime();

export const outboxOpSchema = z.enum(['UPSERT', 'DELETE']);
export type OutboxOp = z.infer<typeof outboxOpSchema>;

export const deltaPullQuerySchema = z.object({
  since: isoDateTimeSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  cursor: z.string().min(1).optional(),
});

export type DeltaPullQuery = z.infer<typeof deltaPullQuerySchema>;

export const outboxMutationSchema = z.object({
  mutationId: z.string().min(1),
  op: outboxOpSchema,
  clientUpdatedAt: isoDateTimeSchema,
});

export type OutboxMutationBase = z.infer<typeof outboxMutationSchema>;

export function buildSyncPushBodySchema<
  TPayload extends z.ZodType<unknown, z.ZodTypeDef, unknown>,
>(payloadSchema: TPayload) {
  return z.object({
    mutations: z
      .array(
        outboxMutationSchema.extend({
          id: uuidSchema,
          payload: payloadSchema.optional(),
        })
      )
      .min(1)
      .max(200),
  });
}

export interface DeltaCondition {
  updatedAt?: { gt: Date };
  OR?: Array<
    | { updatedAt: { gt: Date } }
    | { updatedAt: Date; id: { gt: string } }
  >;
}

/**
 * Builds a reusable Prisma keyset filter for `(updatedAt ASC, id ASC)` delta sync.
 */
export function buildDeltaCursorFilter(
  since?: Date,
  cursor?: KeysetCursor
): DeltaCondition {
  if (cursor) {
    return {
      OR: [
        { updatedAt: { gt: cursor.timestamp } },
        { updatedAt: cursor.timestamp, id: { gt: cursor.id } },
      ],
    };
  }
  if (since) {
    return {
      updatedAt: { gt: since },
    };
  }
  return {};
}
