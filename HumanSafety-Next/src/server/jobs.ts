import "server-only";
import { logServerError } from "@/lib/diagnostics";
import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { failure, success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { JobLock } from "@/server/db/models";

const MAX_RUNTIME_MS = 4 * 60_000; // a crashed run frees its lock after this long

export const JOB_SCHEDULES = [
  { name: "check-in-scheduler", schedule: "*/5 * * * *", intervalMs: 5 * 60_000 },
  { name: "process-notification-outbox", schedule: "* * * * *", intervalMs: 60_000 },
  { name: "process-emergency-escalations", schedule: "*/5 * * * *", intervalMs: 5 * 60_000 },
  { name: "process-device-events", schedule: "* * * * *", intervalMs: 60_000 },
  { name: "reconcile-payments", schedule: "*/15 * * * *", intervalMs: 15 * 60_000 },
  { name: "expire-sessions-and-tokens", schedule: "0 * * * *", intervalMs: 60 * 60_000 },
  { name: "purge-expired-data", schedule: "0 3 * * *", intervalMs: 24 * 60 * 60_000 },
] as const;

export function isJobStale(lastStartedAt: Date | null | undefined, intervalMs: number, now = Date.now()) {
  return !lastStartedAt || now - lastStartedAt.getTime() > intervalMs * 2;
}

export function isJobRunning(lockedUntil: Date | null | undefined, now = Date.now()) {
  return Boolean(lockedUntil && lockedUntil.getTime() > now);
}

/** True when the request carries `Authorization: Bearer $CRON_SECRET` (constant-time comparison). */
export function isCronAuthorized(request: NextRequest) {
  if (!env.CRON_SECRET) return false;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

/**
 * Runs a scheduled job once at a time. Vercel Cron calls GET with `Authorization: Bearer $CRON_SECRET`;
 * POST is accepted too for manual runs. A second invocation while one is running is skipped, and each run
 * leaves a record (start, finish, status, error name) that the Admin Console shows.
 */
export async function runJob(name: string, request: NextRequest, work: () => Promise<Response>) {
  if (!isCronAuthorized(request)) return failure("UNAUTHORIZED_JOB", "Job authentication required.", 401);
  await connectDb();
  const now = new Date();
  try {
    await JobLock.findOneAndUpdate(
      { name, $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }] },
      { $set: { lockedUntil: new Date(now.getTime() + MAX_RUNTIME_MS), lastStartedAt: now }, $inc: { runCount: 1 } },
      { upsert: true },
    );
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return success({ skipped: "already-running", job: name });
    throw error;
  }
  try {
    const response = await work();
    await JobLock.updateOne({ name }, { $set: { lockedUntil: null, lastFinishedAt: new Date(), lastStatus: response.status, lastError: null } });
    return response;
  } catch (error) {
    await JobLock.updateOne({ name }, { $set: { lockedUntil: null, lastFinishedAt: new Date(), lastStatus: 500, lastError: error instanceof Error ? error.name : "unknown" } });
    logServerError(`job.${name}`, error, {}, 0);
    return failure("JOB_FAILED", "The job failed. It will run again on the next schedule.", 500);
  }
}
