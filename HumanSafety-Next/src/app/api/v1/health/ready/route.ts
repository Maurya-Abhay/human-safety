import mongoose from "mongoose";
import { env, isProductionRuntime, productionConfigProblems } from "@/lib/env";
import { failure, success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";

/**
 * Readiness for load balancers and deploy smoke tests. Reports whether the core dependencies are usable and, in
 * production, which required settings are missing (names only, never values). Provider status lives in Admin > Integrations.
 */
export async function GET() {
  const config = isProductionRuntime() ? productionConfigProblems() : [];
  let database = "unavailable";
  if (!config.length) {
    try {
      await connectDb();
      await mongoose.connection.db?.admin().ping();
      database = "connected";
    } catch {
      database = "unavailable";
    }
  }
  const checks = { database, configuration: config.length ? "incomplete" : "complete", rateLimiter: env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN ? "configured" : "not-configured" };
  if (database !== "connected" || config.length) return failure("NOT_READY", "The service is not ready.", 503, [{ checks }, ...config.map((name) => ({ missing: name }))]);
  return success({ status: "ready", checks });
}
