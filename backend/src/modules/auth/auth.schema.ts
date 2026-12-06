import { z } from 'zod';

import { isValidIndianGstin } from '../../utils/validators.util';

export const googleLoginBodySchema = z.object({
  idToken: z.string().min(1, 'Google idToken is required'),
});

export type GoogleLoginBody = z.infer<typeof googleLoginBodySchema>;

export const updateProfileBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Name cannot be empty').max(120).optional(),
    companyName: z.string().trim().max(150).nullable().optional(),
    phone: z.string().trim().max(32).nullable().optional(),
    gstin: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => isValidIndianGstin(val), 'Invalid Indian GSTIN format')
      .nullable()
      .optional(),
    services: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided',
  });

export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;
