import { existsSync } from 'node:fs';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test' && existsSync('.env')) process.loadEnvFile('.env');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    MONGODB_URI: z.string().min(1),
    FRONTEND_URL: z.url().transform((url) => new URL(url).origin),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    ACCESS_TOKEN_MINUTES: z.coerce.number().positive().max(60).default(15),
    REFRESH_TOKEN_DAYS: z.coerce.number().positive().max(90).default(14),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    SMTP_URL: z.string().optional(),
    EMAIL_FROM: z.string().default('Sajag Nepal <no-reply@example.org>'),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, {
    path: ['JWT_REFRESH_SECRET'],
    message: 'must differ from JWT_ACCESS_SECRET',
  })
  .refine((env) => env.NODE_ENV !== 'production' || !!env.SMTP_URL, {
    path: ['SMTP_URL'],
    message: 'is required in production (account verification and password reset use email)',
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.FRONTEND_URL.startsWith('https://'), {
    path: ['FRONTEND_URL'],
    message: 'must use https in production',
  });

const result = schema.safeParse(process.env);
if (!result.success) {
  const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid environment configuration (see backend/.env.example):\n${problems.join('\n')}`);
}

export const env = result.data;
export const isProduction = env.NODE_ENV === 'production';
