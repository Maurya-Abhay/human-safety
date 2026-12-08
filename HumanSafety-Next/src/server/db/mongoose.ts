import mongoose from "mongoose";
import { env, isProductionRuntime, productionConfigProblems } from "@/lib/env";

type MongooseCache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const globalCache = globalThis as typeof globalThis & { mongooseCache?: MongooseCache };
const cache: MongooseCache = globalCache.mongooseCache ?? { conn: null, promise: null };
globalCache.mongooseCache = cache;

export async function connectDb() {
  if (isProductionRuntime()) {
    const problems = productionConfigProblems();
    if (problems.length) throw new Error(`Production configuration is incomplete: ${problems.join(", ")}`);
  }
  if (!env.MONGODB_URI) throw new Error("MONGODB_URI is required");
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    cache.promise = mongoose.connect(env.MONGODB_URI, {
      dbName: env.MONGODB_DB_NAME,
      maxPoolSize: 10,
      // Indexes are created by `npm run migrate` during deployment, not on every serverless cold start.
      autoIndex: process.env.NODE_ENV !== "production",
      serverSelectionTimeoutMS: 10_000,
    });
  }
  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    // Do not permanently cache a rejected connection promise in a warm serverless instance.
    cache.conn = null;
    cache.promise = null;
    throw error;
  }
}
