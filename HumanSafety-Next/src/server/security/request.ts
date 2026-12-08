import "server-only";
import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { env } from "@/lib/env";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

export function validateOrigin(request: NextRequest) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) return true;
  const origin = request.headers.get("origin");
  if (!origin) {
    // Native clients authenticate with bearer tokens; cookie-authenticated browser
    // mutations must include an Origin header so cross-site requests fail closed.
    const hasBearerToken = request.headers.get("authorization")?.toLowerCase().startsWith("bearer ") ?? false;
    // Allow stateless public/native-client requests without cookies. A request
    // carrying browser cookies must provide a matching Origin unless it uses
    // an explicit Bearer token. Browser cookie mutations normally include Origin.
    return hasBearerToken || !request.headers.get("cookie");
  }
  try {
    const allowed = new URL(env.NEXT_PUBLIC_APP_URL).origin;
    return origin === allowed;
  } catch {
    return false;
  }
}

export function rateLimitKey(scope: string, identifier: string) {
  return `${scope}:${createHash("sha256").update(identifier).digest("hex")}`;
}

let redisClient: Redis | null = null;
const limiters = new Map<string, Ratelimit>();

function limiterFor(limit: number, windowSeconds: number) {
  const key = `${limit}:${windowSeconds}`;
  let limiter = limiters.get(key);
  if (!limiter) {
    redisClient ??= new Redis({ url: env.UPSTASH_REDIS_REST_URL as string, token: env.UPSTASH_REDIS_REST_TOKEN as string });
    limiter = new Ratelimit({ redis: redisClient, limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`), prefix: "hs" });
    limiters.set(key, limiter);
  }
  return limiter;
}

/** Sliding-window limit (default 60 s). In production a missing or failing limiter refuses the request (fail closed). */
export async function enforceRateLimit(identifier: string, limit = 10, windowSeconds = 60) {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    if (process.env.NODE_ENV === "production") {
      return { success: false, limited: true, unavailable: true };
    }
    return { success: true, limited: false, unavailable: false };
  }

  try {
    const result = await limiterFor(limit, windowSeconds).limit(`${identifier}:w${windowSeconds}`);
    return { success: result.success, limited: !result.success, unavailable: false };
  } catch (error) {
    console.error("Rate limit provider unavailable", error instanceof Error ? error.name : "unknown error");
    if (process.env.NODE_ENV === "production") return { success: false, limited: true, unavailable: true };
    throw error;
  }
}
