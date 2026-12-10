import { z } from "zod";
import { appUrl, appUrlIsConfigured } from "@/lib/app-url";

/**
 * Dashboards make it easy to paste values with a trailing newline, surrounding quotes, or an empty value copied from
 * `.env.example`. All of those are normalised here: an empty value means "not set".
 */
function clean(value: unknown): unknown {
  if (typeof value !== "string") return value;
  let text = value.trim();
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) text = text.slice(1, -1).trim();
  return text === "" ? undefined : text;
}

const shape = {
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z.string().optional(),
  MONGODB_DB_NAME: z.string().default("humansafety"),
  SESSION_SECRET: z.string().min(32).optional(),
  MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  OTP_HASH_SECRET: z.string().min(32).optional(),
  DEV_FIXED_OTP: z.string().regex(/^\d{6}$/).optional(),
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
  EXTRA_ALLOWED_ORIGINS: z.string().optional(),
  ERROR_WEBHOOK_URL: z.string().url().optional(),
};

const schema = z.object(Object.fromEntries(Object.entries(shape).map(([key, type]) => [key, z.preprocess(clean, type)])) as unknown as typeof shape);

/**
 * A bad value for one variable must not take the whole application down (a ZodError at import time used to turn every
 * route, including /api/v1/health/ready, into an empty HTTP 500). Invalid values are dropped, the rest of the app
 * keeps running with defaults, and every problem is reported by name in `envIssues`, the readiness endpoint and
 * `npm run doctor`.
 */
const input: Record<string, unknown> = { ...process.env, NEXT_PUBLIC_APP_URL: appUrl() };
export const envIssues: string[] = [];
let parsed = schema.safeParse(input);
if (!parsed.success) {
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "unknown");
    envIssues.push(`${key} (${issue.message})`);
    delete input[key];
  }
  parsed = schema.safeParse(input);
  if (!parsed.success) throw parsed.error;
}
export const env = parsed.data;

const placeholders = /^(change-me|changeme|example|your-|xxx|placeholder|replace-with)/i;
const embeddedPlaceholders = /(?:\bexample\.(?:com|net|org)\b|@your-[\w-]+|\/your-[\w-]+)/i;

const isPlaceholder = (value: string) => placeholders.test(value) || embeddedPlaceholders.test(value);

export type ConfigReport = {
  /** Without these the application cannot run safely; database access is refused and the reason is logged. */
  blocking: string[];
  /** The application runs, but a feature is degraded or an operational safeguard is missing. */
  warnings: string[];
};

/**
 * Names only, never values. `blocking` gates the first database connection at runtime (never during `next build`).
 * Missing provider keys or CRON_SECRET are warnings: only the feature that needs them stops working, instead of
 * every database-backed page and API failing at once.
 */
export function productionConfigReport(): ConfigReport {
  const blocking: string[] = [];
  const warnings: string[] = [];
  const check = (list: string[], name: keyof typeof env, minLength = 1) => {
    const value = env[name];
    if (typeof value !== "string" || value.length < minLength || isPlaceholder(value)) list.push(String(name));
  };
  check(blocking, "MONGODB_URI");
  check(blocking, "SESSION_SECRET", 32);
  check(blocking, "MFA_ENCRYPTION_KEY", 32);
  check(blocking, "OTP_HASH_SECRET", 32);
  if (!env.NEXT_PUBLIC_APP_URL.startsWith("https://")) blocking.push("NEXT_PUBLIC_APP_URL (must be https)");
  if (isPlaceholder(env.NEXT_PUBLIC_APP_URL)) blocking.push("NEXT_PUBLIC_APP_URL (placeholder)");
  if (!appUrlIsConfigured() && !blocking.includes("NEXT_PUBLIC_APP_URL (must be https)")) warnings.push("NEXT_PUBLIC_APP_URL (not set; using the Vercel production domain)");

  check(warnings, "CRON_SECRET", 24); // without it every scheduled job returns 401: SOS escalation and reminders do not run
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) warnings.push("UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (rate limits use the MongoDB fallback)");
  if (env.SMS_PROVIDER === "twilio") for (const name of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"] as const) check(warnings, name);
  if (env.VOICE_PROVIDER === "twilio") for (const name of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"] as const) check(warnings, name);
  if (env.EMAIL_PROVIDER === "resend") for (const name of ["RESEND_API_KEY", "RESEND_FROM_EMAIL"] as const) check(warnings, name);
  if (env.EMAIL_PROVIDER === "ethereal") {
    for (const name of ["ETHEREAL_USER", "ETHEREAL_PASSWORD"] as const) check(warnings, name);
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
      warnings.push("EMAIL_PROVIDER (Ethereal is test-only)");
    }
  }
  if (env.PUSH_PROVIDER === "fcm") for (const name of ["FCM_PROJECT_ID", "FCM_CLIENT_EMAIL", "FCM_PRIVATE_KEY"] as const) check(warnings, name);
  if (env.AI_PROVIDER === "openai") for (const name of ["AI_API_KEY", "AI_MODEL"] as const) check(warnings, name);
  if (env.STORAGE_PROVIDER === "vercel-blob") {
    if (!env.BLOB_READ_WRITE_TOKEN && !(env.BLOB_STORE_ID && env.VERCEL_OIDC_TOKEN)) warnings.push("BLOB_READ_WRITE_TOKEN or Vercel Blob OIDC configuration");
    check(warnings, "CLAMAV_HOST");
    if (!env.CLAMAV_PORT) warnings.push("CLAMAV_PORT");
  }
  for (const issue of envIssues) warnings.push(`${issue} (ignored)`);
  return { blocking, warnings };
}

/** Backwards-compatible: the problems that block the application. */
export function productionConfigProblems(): string[] {
  return productionConfigReport().blocking;
}

export const isProductionRuntime = () => process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";

export function imagekitConfigured() {
  return Boolean(env.IMAGEKIT_PRIVATE_KEY && env.IMAGEKIT_URL_ENDPOINT);
}
