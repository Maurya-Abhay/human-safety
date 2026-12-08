import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

export function hashOtp(code: string) {
  const secret = env.OTP_HASH_SECRET ?? (process.env.NODE_ENV === "production" ? "" : "local-development-only-otp-secret-change-before-deploy");
  if (secret.length < 32) throw new Error("OTP_HASH_SECRET must contain at least 32 characters.");
  return createHash("sha256").update(`${secret}:${code}`).digest("hex");
}

export function verifyOtp(code: string, expectedHash: string) {
  const actual = Buffer.from(hashOtp(code), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function getDevelopmentFixedOtp(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  return env.DEV_FIXED_OTP ?? null;
}
