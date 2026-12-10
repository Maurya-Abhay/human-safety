import mongoose from "mongoose";
import { env, isProductionRuntime, productionConfigReport } from "@/lib/env";
import { logServerError } from "@/lib/diagnostics";

type MongooseCache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null; indexesRequested?: boolean };
const globalCache = globalThis as typeof globalThis & { mongooseCache?: MongooseCache };
const cache: MongooseCache = globalCache.mongooseCache ?? { conn: null, promise: null };
globalCache.mongooseCache = cache;

/** Thrown when a required setting is missing; the message lists variable NAMES only. */
export class ConfigurationError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Production configuration is incomplete: ${missing.join(", ")}`);
    this.name = "ConfigurationError";
  }
}

/** Builds missing indexes once per schema version without delaying the request that triggered the connection. */
async function scheduleIndexEnsure() {
  if (cache.indexesRequested || process.env.AUTO_INDEXES === "false") return;
  cache.indexesRequested = true;
  const run = async () => {
    try {
      const { ensureIndexes } = await import("@/server/db/ensure-indexes");
      await ensureIndexes();
    } catch (error) {
      logServerError("db.indexes", error);
    }
  };
  try {
    const { after } = await import("next/server");
    after(run); // keeps the serverless function alive until the work finishes
  } catch {
    void run(); // outside a request (scripts, tests)
  }
}

export async function connectDb() {
  if (isProductionRuntime()) {
    const { blocking } = productionConfigReport();
    if (blocking.length) {
      const error = new ConfigurationError(blocking);
      logServerError("db.config", error, {}, 60_000);
      throw error;
    }
  }
  if (!env.MONGODB_URI) throw new ConfigurationError(["MONGODB_URI"]);
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    cache.promise = mongoose.connect(env.MONGODB_URI, {
      dbName: env.MONGODB_DB_NAME,
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 60_000,
      // Indexes are ensured once per schema version by ensure-indexes.ts (and reconciled by `npm run migrate`).
      autoIndex: process.env.NODE_ENV !== "production",
      serverSelectionTimeoutMS: 8_000,
      connectTimeoutMS: 8_000,
      socketTimeoutMS: 45_000,
    });
  }
  try {
    cache.conn = await cache.promise;
    if (isProductionRuntime()) void scheduleIndexEnsure();
    return cache.conn;
  } catch (error) {
    // Do not permanently cache a rejected connection promise in a warm serverless instance.
    cache.conn = null;
    cache.promise = null;
    logServerError("db.connect", error, {}, 30_000);
    throw error;
  }
}
