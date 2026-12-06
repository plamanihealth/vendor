import { z } from 'zod';

import {
  buildSyncPushBodySchema,
  deltaPullQuerySchema,
  uuidSchema,
} from '../../common/schemas/sync.schema';
import { isValidIndianGstin } from '../../utils/validators.util';

export const vendorPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Vendor name is required').max(160),
  companyName: z.string().trim().max(160).nullable().optional(),
  memoryTag: z.string().trim().max(160).nullable().optional(),
  category: z.string().trim().max(100).nullable().optional(),
  phoneRaw: z.string().trim().min(7, 'Phone number is required').max(32),
  gstin: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => isValidIndianGstin(val), 'Invalid Indian GSTIN format')
    .nullable()
    .optional(),
});

export type VendorPayload = z.infer<typeof vendorPayloadSchema>;

export const vendorSyncPushBodySchema = buildSyncPushBodySchema(vendorPayloadSchema);
export type VendorSyncPushBody = z.infer<typeof vendorSyncPushBodySchema>;

export const vendorDeltaPullQuerySchema = deltaPullQuerySchema;
export type VendorDeltaPullQuery = z.infer<typeof vendorDeltaPullQuerySchema>;

export const vendorIdParamSchema = z.object({
  id: uuidSchema,
});
export type VendorIdParam = z.infer<typeof vendorIdParamSchema>;
