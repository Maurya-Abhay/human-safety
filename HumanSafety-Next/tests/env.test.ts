import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("productionConfigProblems", () => {
  it("rejects example placeholders for production secrets", async () => {
    const config: Record<string, string> = {
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://humansafety.test",
      MONGODB_URI: "mongodb+srv://db-host/humansafety",
      SESSION_SECRET: "replace-with-32-byte-random-secret",
      MFA_ENCRYPTION_KEY: "replace-with-a-separate-32-byte-random-secret",
      OTP_HASH_SECRET: "replace-with-32-byte-random-secret",
      CRON_SECRET: "a-valid-length-cron-secret-value",
      UPSTASH_REDIS_REST_URL: "https://redis-host",
      UPSTASH_REDIS_REST_TOKEN: "a-redis-token",
      EMAIL_PROVIDER: "disabled",
      SMS_PROVIDER: "disabled",
      PUSH_PROVIDER: "disabled",
      AI_PROVIDER: "disabled",
      STORAGE_PROVIDER: "disabled",
    };
    for (const [name, value] of Object.entries(config)) vi.stubEnv(name, value);

    vi.resetModules();
    const { productionConfigProblems } = await import("../src/lib/env");

    expect(productionConfigProblems()).toEqual(
      expect.arrayContaining(["SESSION_SECRET", "MFA_ENCRYPTION_KEY", "OTP_HASH_SECRET"]),
    );
  });

  it("rejects placeholder domains in the public application URL", async () => {
    const config: Record<string, string> = {
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://your-domain.example.com",
      MONGODB_URI: "mongodb+srv://db-host/humansafety",
      SESSION_SECRET: "a".repeat(32),
      MFA_ENCRYPTION_KEY: "b".repeat(32),
      OTP_HASH_SECRET: "c".repeat(32),
      CRON_SECRET: "a-valid-length-cron-secret-value",
      UPSTASH_REDIS_REST_URL: "https://redis-host",
      UPSTASH_REDIS_REST_TOKEN: "a-redis-token",
      EMAIL_PROVIDER: "disabled",
      SMS_PROVIDER: "disabled",
      PUSH_PROVIDER: "disabled",
      AI_PROVIDER: "disabled",
      STORAGE_PROVIDER: "disabled",
    };
    for (const [name, value] of Object.entries(config)) vi.stubEnv(name, value);

    vi.resetModules();
    const { productionConfigProblems } = await import("../src/lib/env");

    expect(productionConfigProblems()).toContain("NEXT_PUBLIC_APP_URL (placeholder)");
  });
});
