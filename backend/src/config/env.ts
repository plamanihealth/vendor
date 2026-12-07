import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

export type AppProfile = 'dev' | 'prod';

function resolveProfile(): AppProfile {
  const rawProfile = process.env.APP_PROFILE?.trim().toLowerCase();
  if (rawProfile === 'dev' || rawProfile === 'prod') {
    return rawProfile;
  }
  if (rawProfile && rawProfile.length > 0) {
    throw new Error(
      `Invalid APP_PROFILE "${process.env.APP_PROFILE}". Expected "dev" or "prod".`
    );
  }
  return process.env.NODE_ENV === 'production' ? 'prod' : 'dev';
}

const activeProfile: AppProfile = resolveProfile();

// Load .env.${profile} only if present; override: false ensures runtime env vars (Coolify/Docker) always win.
const profileEnvPath = path.resolve(process.cwd(), `.env.${activeProfile}`);
if (fs.existsSync(profileEnvPath)) {
  dotenv.config({ path: profileEnvPath, override: false });
} else if (activeProfile === 'dev') {
  const fallbackDevEnvPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(fallbackDevEnvPath)) {
    dotenv.config({ path: fallbackDevEnvPath, override: false });
  }
}

const defaultNodeEnv = activeProfile === 'prod' ? 'production' : 'development';

const rawEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default(defaultNodeEnv),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z
      .string({ required_error: 'DATABASE_URL is required' })
      .trim()
      .min(1, 'DATABASE_URL is required')
      .refine(
        (val) => val.startsWith('postgres://') || val.startsWith('postgresql://'),
        'DATABASE_URL must be a valid PostgreSQL connection string'
      ),
    JWT_SECRET: z
      .string({ required_error: 'JWT_SECRET is required' })
      .min(16, 'JWT_SECRET must be at least 16 characters'),
    JWT_REFRESH_SECRET: z.string().trim().optional(),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('30d'),
    GOOGLE_WEB_CLIENT_ID: z
      .string({ required_error: 'GOOGLE_WEB_CLIENT_ID is required' })
      .trim()
      .min(1, 'GOOGLE_WEB_CLIENT_ID is required'),
    GOOGLE_ANDROID_CLIENT_ID: z
      .string({ required_error: 'GOOGLE_ANDROID_CLIENT_ID is required' })
      .trim()
      .min(1, 'GOOGLE_ANDROID_CLIENT_ID is required'),
    GOOGLE_IOS_CLIENT_ID: z.string().trim().optional(),
    CORS_ORIGINS: z.string().trim().optional(),
    RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300),
    R2_ACCOUNT_ID: z.string().trim().optional(),
    R2_ACCESS_KEY_ID: z.string().trim().optional(),
    R2_SECRET_ACCESS_KEY: z.string().trim().optional(),
    R2_BUCKET_NAME: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (activeProfile === 'prod' || data.NODE_ENV === 'production') {
      if (data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET must be at least 32 characters in prod',
        });
      }
      if (data.JWT_REFRESH_SECRET && data.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET must be at least 32 characters in prod',
        });
      }
      if (
        data.JWT_SECRET.includes('replace-with') ||
        data.GOOGLE_WEB_CLIENT_ID.includes('your-web-client-id') ||
        data.GOOGLE_ANDROID_CLIENT_ID.includes('your-android-client-id')
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['APP_PROFILE'],
          message: 'Placeholder credentials are not allowed in prod',
        });
      }
    }
  });

const parsed = rawEnvSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
    .join('; ');
  throw new Error(
    `[APP_PROFILE=${activeProfile}] Invalid environment configuration: ${formatted}`
  );
}

const corsOrigins = (parsed.data.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

export interface BackendConfig {
  readonly profile: AppProfile;
  readonly isDev: boolean;
  readonly isProd: boolean;
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly port: number;
  readonly databaseUrl: string;
  readonly jwtSecret: string;
  readonly jwtRefreshSecret?: string;
  readonly jwtExpiresIn: string;
  readonly googleWebClientId: string;
  readonly googleAndroidClientId: string;
  readonly googleIosClientId?: string;
  readonly corsOrigins: readonly string[];
  readonly rateLimitWindowMs: number;
  readonly rateLimitMax: number;
  readonly r2: {
    readonly accountId?: string;
    readonly accessKeyId?: string;
    readonly secretAccessKey?: string;
    readonly bucketName?: string;
  };
}

export const config: BackendConfig = {
  profile: activeProfile,
  isDev: activeProfile === 'dev',
  isProd: activeProfile === 'prod',
  nodeEnv: parsed.data.NODE_ENV,
  port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL,
  jwtSecret: parsed.data.JWT_SECRET,
  jwtRefreshSecret: parsed.data.JWT_REFRESH_SECRET || undefined,
  jwtExpiresIn: parsed.data.JWT_EXPIRES_IN,
  googleWebClientId: parsed.data.GOOGLE_WEB_CLIENT_ID,
  googleAndroidClientId: parsed.data.GOOGLE_ANDROID_CLIENT_ID,
  googleIosClientId: parsed.data.GOOGLE_IOS_CLIENT_ID || undefined,
  corsOrigins,
  rateLimitWindowMs: parsed.data.RATE_LIMIT_WINDOW_MS,
  rateLimitMax: parsed.data.RATE_LIMIT_MAX,
  r2: {
    accountId: parsed.data.R2_ACCOUNT_ID || undefined,
    accessKeyId: parsed.data.R2_ACCESS_KEY_ID || undefined,
    secretAccessKey: parsed.data.R2_SECRET_ACCESS_KEY || undefined,
    bucketName: parsed.data.R2_BUCKET_NAME || undefined,
  },
};
