import "server-only";
import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { env } from "@/lib/env";
import { logServerError } from "@/lib/diagnostics";
import { connectDb } from "@/server/db/mongoose";
import { RateLimitBucket } from "@/server/db/models";
import { isAllowedOrigin } from "@/lib/app-url";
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
  return isAllowedOrigin(origin);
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

const LIMITER_CODES = { ok: { success: true, limited: false, unavailable: false }, limited: { success: false, limited: true, unavailable: false }, unavailable: { success: false, limited: true, unavailable: true } } as const;

type CounterModel = { findOneAndUpdate: (filter: unknown, update: unknown, options: unknown) => { lean: () => Promise<{ count: number } | null> } };

/**
 * Fixed-window counter in MongoDB, one atomic upsert per request. Used automatically when Upstash Redis is not
 * configured (or is down), so a missing Redis never turns the whole API into HTTP 429. Slightly coarser than the
 * Redis sliding window (a client can burst up to 2x at a window boundary) but every limit is still enforced.
 */
export async function mongoRateLimit(identifier: string, limit: number, windowSeconds: number, now = Date.now()): Promise<boolean> {
  await connectDb();
  const windowMs = windowSeconds * 1000;
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const id = `${identifier}:w${windowSeconds}:${windowStart}`;
  const Bucket = RateLimitBucket as unknown as CounterModel;
  const bump = () => Bucket.findOneAndUpdate({ _id: id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + windowMs * 2) } }, { upsert: true, new: true, projection: { count: 1 } }).lean();
  let doc: { count: number } | null;
  try {
    doc = await bump();
  } catch (error) {
    // Two first requests can race on the upsert; the loser retries once against the document the winner created.
    if ((error as { code?: number }).code !== 11000) throw error;
    doc = await bump();
  }
  return (doc?.count ?? 1) <= limit;
}

/**
 * Rate limit (default 10 per 60 s). Upstash Redis sliding window when configured, otherwise the MongoDB counter.
 * In production any failure refuses the request (fail closed); outside production an unconfigured limiter allows it.
 */
export async function enforceRateLimit(identifier: string, limit = 10, windowSeconds = 60) {
  const production = process.env.NODE_ENV === "production";
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const result = await limiterFor(limit, windowSeconds).limit(`${identifier}:w${windowSeconds}`);
      return result.success ? LIMITER_CODES.ok : LIMITER_CODES.limited;
    } catch (error) {
      logServerError("rate-limit.redis", error);
      if (!production) throw error;
      // Redis is down: fall through to the MongoDB counter instead of refusing every request.
    }
  } else if (!production) {
    return LIMITER_CODES.ok;
  }
  try {
    return (await mongoRateLimit(identifier, limit, windowSeconds)) ? LIMITER_CODES.ok : LIMITER_CODES.limited;
  } catch (error) {
    logServerError("rate-limit.mongo", error);
    return LIMITER_CODES.unavailable;
  }
}
