import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z.string().optional(),
  MONGODB_DB_NAME: z.string().default("humansafety"),
  SESSION_SECRET: z.string().min(32).optional(),
  MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  OTP_HASH_SECRET: z.string().min(32).optional(),
  DEV_FIXED_OTP: z.preprocess((value) => value === "" ? undefined : value, z.string().regex(/^\d{6}$/).optional()),
  EMAIL_PROVIDER: z.enum(["disabled", "resend", "ethereal"]).default("disabled"),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().min(3).max(254).optional(),
  RESEND_WEBHOOK_SECRET: z.string().optional(),
  ETHEREAL_USER: z.string().optional(),
  ETHEREAL_PASSWORD: z.string().optional(),
  ETHEREAL_FROM_EMAIL: z.string().min(3).max(254).optional(),
  SMS_PROVIDER: z.enum(["disabled", "twilio"]).default("disabled"),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_NUMBER: z.string().optional(),
  VOICE_PROVIDER: z.enum(["disabled", "twilio"]).default("disabled"),
  ADMIN_BOOTSTRAP_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  PUSH_PROVIDER: z.enum(["disabled", "fcm"]).default("disabled"),
  FCM_PROJECT_ID: z.string().optional(),
  FCM_CLIENT_EMAIL: z.string().optional(),
  FCM_PRIVATE_KEY: z.string().optional(),
  AI_PROVIDER: z.enum(["disabled", "openai"]).default("disabled"),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  STORAGE_PROVIDER: z.enum(["disabled", "vercel-blob"]).default("disabled"),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  BLOB_STORE_ID: z.string().optional(),
  VERCEL_OIDC_TOKEN: z.string().optional(),
  CLAMAV_HOST: z.string().optional(),
  CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  IMAGEKIT_PRIVATE_KEY: z.string().optional(),
  IMAGEKIT_URL_ENDPOINT: z.string().url().optional(),
});

export const env = schema.parse({
  ...process.env,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});

const placeholders = /^(change-me|changeme|example|your-|xxx|placeholder|replace-with)/i;
const embeddedPlaceholders = /(?:\bexample\.(?:com|net|org)\b|@your-[\w-]+|\/your-[\w-]+)/i;

const isPlaceholder = (value: string) => placeholders.test(value) || embeddedPlaceholders.test(value);

/**
 * Settings a production deployment cannot run safely without. Used by the readiness check and before the
 * first database connection at runtime (never during `next build`). Returns names only, never values.
 */
export function productionConfigProblems(): string[] {
  const problems: string[] = [];
  const need = (name: keyof typeof env, minLength = 1) => {
    const value = env[name];
    if (typeof value !== "string" || value.length < minLength || isPlaceholder(value)) problems.push(String(name));
  };
  need("MONGODB_URI");
  need("SESSION_SECRET", 32);
  need("MFA_ENCRYPTION_KEY", 32);
  need("OTP_HASH_SECRET", 32);
  need("CRON_SECRET", 24);
  need("UPSTASH_REDIS_REST_URL");
  need("UPSTASH_REDIS_REST_TOKEN");
  if (!env.NEXT_PUBLIC_APP_URL.startsWith("https://")) problems.push("NEXT_PUBLIC_APP_URL (must be https)");
  if (isPlaceholder(env.NEXT_PUBLIC_APP_URL)) problems.push("NEXT_PUBLIC_APP_URL (placeholder)");
  if (env.SMS_PROVIDER === "twilio") for (const name of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"] as const) need(name);
  if (env.VOICE_PROVIDER === "twilio") for (const name of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"] as const) need(name);
  if (env.EMAIL_PROVIDER === "resend") for (const name of ["RESEND_API_KEY", "RESEND_FROM_EMAIL"] as const) need(name);
  if (env.EMAIL_PROVIDER === "ethereal") {
    for (const name of ["ETHEREAL_USER", "ETHEREAL_PASSWORD"] as const) need(name);
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
      problems.push("EMAIL_PROVIDER (Ethereal is test-only)");
    }
  }
  if (env.PUSH_PROVIDER === "fcm") for (const name of ["FCM_PROJECT_ID", "FCM_CLIENT_EMAIL", "FCM_PRIVATE_KEY"] as const) need(name);
  if (env.AI_PROVIDER === "openai") for (const name of ["AI_API_KEY", "AI_MODEL"] as const) need(name);
  if (env.STORAGE_PROVIDER === "vercel-blob") {
    if (!env.BLOB_READ_WRITE_TOKEN && !(env.BLOB_STORE_ID && env.VERCEL_OIDC_TOKEN)) problems.push("BLOB_READ_WRITE_TOKEN or Vercel Blob OIDC configuration");
    need("CLAMAV_HOST");
    if (!env.CLAMAV_PORT) problems.push("CLAMAV_PORT");
  }
  return problems;
}

export const isProductionRuntime = () => process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";

export function imagekitConfigured() {
  return Boolean(env.IMAGEKIT_PRIVATE_KEY && env.IMAGEKIT_URL_ENDPOINT);
}
