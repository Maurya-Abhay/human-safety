import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const required = (extra: Record<string, string> = {}) => {
  const values: Record<string, string> = {
    NODE_ENV: "production",
    NEXT_PUBLIC_APP_URL: "https://humansafety.test",
    MONGODB_URI: "mongodb+srv://user:pw@cluster0.abcde.mongodb.net/humansafety",
    SESSION_SECRET: "a".repeat(40),
    MFA_ENCRYPTION_KEY: "b".repeat(40),
    OTP_HASH_SECRET: "c".repeat(40),
    ...extra,
  };
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
};

describe("environment parsing never crashes the application", () => {
  it("treats empty values copied from .env.example as not set", async () => {
    required({ CLAMAV_PORT: "", IMAGEKIT_URL_ENDPOINT: "", RESEND_FROM_EMAIL: "", CRON_SECRET: "", DEV_FIXED_OTP: "", ERROR_WEBHOOK_URL: "" });
    const { env, envIssues } = await import("@/lib/env");
    expect(envIssues).toEqual([]);
    expect(env.CLAMAV_PORT).toBeUndefined();
    expect(env.IMAGEKIT_URL_ENDPOINT).toBeUndefined();
  });

  it("strips quotes and whitespace pasted into a hosting dashboard", async () => {
    required({ MONGODB_URI: `  "mongodb+srv://user:pw@cluster0.abcde.mongodb.net/humansafety"\n`, SESSION_SECRET: `'${"a".repeat(40)}'` });
    const { env, productionConfigReport } = await import("@/lib/env");
    expect(env.MONGODB_URI?.startsWith("mongodb+srv://")).toBe(true);
    expect(env.SESSION_SECRET).toBe("a".repeat(40));
    expect(productionConfigReport().blocking).toEqual([]);
  });

  it("drops an invalid value, keeps running and reports its name", async () => {
    required({ SMS_PROVIDER: "carrier-pigeon", IMAGEKIT_URL_ENDPOINT: "not a url" });
    const { env, envIssues } = await import("@/lib/env");
    expect(env.SMS_PROVIDER).toBe("disabled");
    expect(envIssues.join(" ")).toMatch(/SMS_PROVIDER/);
    expect(envIssues.join(" ")).toMatch(/IMAGEKIT_URL_ENDPOINT/);
  });

  it("reports a too-short secret as blocking instead of throwing at import", async () => {
    required({ SESSION_SECRET: "short" });
    const { productionConfigReport } = await import("@/lib/env");
    expect(productionConfigReport().blocking).toContain("SESSION_SECRET");
  });
});

describe("blocking problems versus warnings", () => {
  it("does not take the database down for a missing CRON_SECRET, Upstash or provider key", async () => {
    required({ SMS_PROVIDER: "twilio", EMAIL_PROVIDER: "resend" });
    const { productionConfigReport } = await import("@/lib/env");
    const report = productionConfigReport();
    expect(report.blocking).toEqual([]);
    const warnings = report.warnings.join(" | ");
    expect(warnings).toMatch(/CRON_SECRET/);
    expect(warnings).toMatch(/UPSTASH/);
    expect(warnings).toMatch(/TWILIO_ACCOUNT_SID/);
    expect(warnings).toMatch(/RESEND_API_KEY/);
  });

  it("blocks on the settings the application truly cannot run without", async () => {
    required({ MONGODB_URI: "", OTP_HASH_SECRET: "replace-with-32-byte-random-secret-value", NEXT_PUBLIC_APP_URL: "http://insecure.test" });
    const { productionConfigReport } = await import("@/lib/env");
    expect(productionConfigReport().blocking).toEqual(expect.arrayContaining(["MONGODB_URI", "OTP_HASH_SECRET", "NEXT_PUBLIC_APP_URL (must be https)"]));
  });
});

describe("public URL resolution", () => {
  it("falls back to the Vercel production domain when NEXT_PUBLIC_APP_URL is missing", async () => {
    required({ NEXT_PUBLIC_APP_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "safe.example-app.in" });
    const { appUrl, allowedOrigins, isAllowedOrigin } = await import("@/lib/app-url");
    expect(appUrl()).toBe("https://safe.example-app.in");
    expect(allowedOrigins()).toContain("https://safe.example-app.in");
    expect(isAllowedOrigin("https://evil.test")).toBe(false);
  });

  it("allows extra origins only when listed and ignores malformed entries", async () => {
    required({ EXTRA_ALLOWED_ORIGINS: "https://www.humansafety.test, nonsense ,https://app.humansafety.test/" });
    const { isAllowedOrigin } = await import("@/lib/app-url");
    expect(isAllowedOrigin("https://humansafety.test")).toBe(true);
    expect(isAllowedOrigin("https://www.humansafety.test")).toBe(true);
    expect(isAllowedOrigin("https://app.humansafety.test")).toBe(true);
    expect(isAllowedOrigin("https://humansafety.test.evil.test")).toBe(false);
  });
});
