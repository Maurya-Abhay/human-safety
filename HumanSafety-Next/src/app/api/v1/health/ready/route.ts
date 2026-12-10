import type { NextRequest } from "next/server";
import mongoose from "mongoose";
import { classifyDbError, describeError } from "@/lib/diagnostics";
import { env, isProductionRuntime, productionConfigReport } from "@/lib/env";
import { failure, success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { readIndexStatus } from "@/server/db/ensure-indexes";
import { isJobStale, isCronAuthorized, JOB_SCHEDULES } from "@/server/jobs";
import { JobLock } from "@/server/db/models";

export const dynamic = "force-dynamic";

/**
 * Readiness for load balancers and deploy smoke tests.
 *
 * Anyone gets a coarse answer (ready / not ready and which check failed). A caller that sends
 * `Authorization: Bearer $CRON_SECRET` also gets the cause and the fix (missing variable NAMES, the database failure
 * class such as "Atlas Network Access blocks Vercel", index status, stale scheduled jobs). Values are never returned.
 */
export async function GET(request: NextRequest) {
  const detailed = isCronAuthorized(request);
  const report = isProductionRuntime() ? productionConfigReport() : { blocking: [] as string[], warnings: [] as string[] };

  let database: "connected" | "unavailable" = "unavailable";
  let databaseMs: number | undefined;
  let databaseFailure: { kind: string; hint: string; error: ReturnType<typeof describeError> } | undefined;
  if (!report.blocking.length) {
    const started = Date.now();
    try {
      await connectDb();
      await mongoose.connection.db?.admin().ping();
      database = "connected";
      databaseMs = Date.now() - started;
    } catch (error) {
      databaseFailure = { ...classifyDbError(error), error: describeError(error) };
    }
  }

  const rateLimiter = env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN ? "redis" : "mongodb-fallback";
  const checks = { database, configuration: report.blocking.length ? "incomplete" : "complete", rateLimiter };

  const extra: Record<string, unknown> = {};
  if (detailed) {
    extra.warnings = report.warnings;
    if (databaseMs !== undefined) extra.databaseLatencyMs = databaseMs;
    if (database === "connected") {
      extra.indexes = await readIndexStatus();
      try {
        const locks = await JobLock.find({ name: { $in: JOB_SCHEDULES.map((job) => job.name) } }).select("name lastStartedAt lastStatus lastError").lean() as { name: string; lastStartedAt?: Date; lastStatus?: number; lastError?: string }[];
        extra.jobs = JOB_SCHEDULES.map((job) => {
          const lock = locks.find((item) => item.name === job.name);
          return { name: job.name, stale: isJobStale(lock?.lastStartedAt, job.intervalMs), lastStartedAt: lock?.lastStartedAt ?? null, lastStatus: lock?.lastStatus ?? null, lastError: lock?.lastError ?? null };
        });
      } catch { /* the database check above already reports connectivity */ }
    }
  }

  if (database !== "connected" || report.blocking.length) {
    const details: unknown[] = [{ checks }, ...report.blocking.map((name) => ({ missing: name }))];
    if (detailed && databaseFailure) details.push({ database: databaseFailure });
    if (detailed) details.push(extra);
    return failure("NOT_READY", "The service is not ready.", 503, details);
  }
  return success({ status: "ready", checks, ...(detailed ? extra : {}) });
}
