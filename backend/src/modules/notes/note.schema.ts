import { z } from 'zod';

import {
  buildSyncPushBodySchema,
  deltaPullQuerySchema,
  isoDateTimeSchema,
  uuidSchema,
} from '../../common/schemas/sync.schema';

export const followUpStatusSchema = z.enum(['PENDING', 'DONE', 'CLEARED']);
export type FollowUpStatus = z.infer<typeof followUpStatusSchema>;

export const notePayloadSchema = z.object({
  contactId: uuidSchema.nullable().optional(),
  callLogId: uuidSchema.nullable().optional(),
  content: z.string().trim().min(1, 'Note content cannot be empty').max(4000),
  notedAt: isoDateTimeSchema,
  followUpAt: isoDateTimeSchema.nullable().optional(),
  followUpStatus: followUpStatusSchema.nullable().optional(),
});

export type NotePayload = z.infer<typeof notePayloadSchema>;

export const noteSyncPushBodySchema = buildSyncPushBodySchema(notePayloadSchema);
export type NoteSyncPushBody = z.infer<typeof noteSyncPushBodySchema>;

export const noteDeltaPullQuerySchema = deltaPullQuerySchema;
export type NoteDeltaPullQuery = z.infer<typeof noteDeltaPullQuerySchema>;

export const followUpListQuerySchema = z.object({
  segment: z.enum(['active', 'past']).default('active'),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).optional(),
});
export type FollowUpListQuery = z.infer<typeof followUpListQuerySchema>;
