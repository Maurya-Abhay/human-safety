import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/lib/env";

/** Keyed fingerprint for values we must correlate but never store (IP addresses, emails). */
export function fingerprint(value: string) {
  const secret = env.SESSION_SECRET ?? (process.env.NODE_ENV === "production" ? "" : "local-development-fingerprint-secret-change-me");
  if (secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return createHmac("sha256", secret).update(value).digest("hex").slice(0, 16);
}
