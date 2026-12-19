import { z } from 'zod';

import {
  buildSyncPushBodySchema,
  deltaPullQuerySchema,
  isoDateTimeSchema,
  uuidSchema,
} from '../../common/schemas/sync.schema';

export const contactPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Contact name is required').max(160),
  companyName: z.string().trim().max(160).nullable().optional(),
  memoryTag: z.string().trim().max(160).nullable().optional(),
  category: z.string().trim().max(100).nullable().optional(),
  phoneRaw: z.string().trim().min(7, 'Phone number is required').max(32),
  deletedAt: isoDateTimeSchema.nullable().optional(),
});

export type ContactPayload = z.infer<typeof contactPayloadSchema>;

export const contactSyncPushBodySchema = buildSyncPushBodySchema(contactPayloadSchema);
export type ContactSyncPushBody = z.infer<typeof contactSyncPushBodySchema>;

export const contactDeltaPullQuerySchema = deltaPullQuerySchema;
export type ContactDeltaPullQuery = z.infer<typeof contactDeltaPullQuerySchema>;

export const contactIdParamSchema = z.object({
  id: uuidSchema,
});
export type ContactIdParam = z.infer<typeof contactIdParamSchema>;
