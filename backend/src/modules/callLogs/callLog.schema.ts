import { z } from 'zod';

import {
  buildSyncPushBodySchema,
  deltaPullQuerySchema,
  isoDateTimeSchema,
  uuidSchema,
} from '../../common/schemas/sync.schema';

export const callDirectionSchema = z.enum(['INCOMING', 'OUTGOING', 'MISSED', 'MANUAL']);

export const callLogPayloadSchema = z.object({
  contactId: uuidSchema,
  osCallKey: z.string().trim().min(1).max(160).nullable().optional(),
  direction: callDirectionSchema,
  durationSeconds: z.number().int().min(0).default(0),
  calledAt: isoDateTimeSchema,
});

export type CallLogPayload = z.infer<typeof callLogPayloadSchema>;

export const callLogSyncPushBodySchema = buildSyncPushBodySchema(callLogPayloadSchema);
export type CallLogSyncPushBody = z.infer<typeof callLogSyncPushBodySchema>;

export const callLogDeltaPullQuerySchema = deltaPullQuerySchema;
export type CallLogDeltaPullQuery = z.infer<typeof callLogDeltaPullQuerySchema>;

export const callLogHistoryQuerySchema = z.object({
  contactId: uuidSchema.optional(),
  direction: z.enum(['ALL', 'MISSED']).default('ALL'),
  includeManual: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  cursor: z.string().min(1).optional(),
});

export type CallLogHistoryQuery = z.infer<typeof callLogHistoryQuerySchema>;

export const clearCallLogsQuerySchema = z.object({
  contactId: uuidSchema.optional(),
});

export type ClearCallLogsQuery = z.infer<typeof clearCallLogsQuerySchema>;
