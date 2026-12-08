import type { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { DeviceEvent, JobRun } from "@/server/db/models";
import { runJob } from "@/server/jobs";
import { autoConfirmEvent } from "@/server/mobile/device-events";

/**
 * Safety net for automatic alerts: if a crash/fall countdown ran out but the phone could not call `auto-confirm` (it was
 * damaged, offline or switched off), the alert is still sent. Each event is claimed atomically, so a run overlapping the app
 * never alerts twice.
 */
async function handler(request: NextRequest) {
  await connectDb();
  const runKey = request.headers.get("x-job-run-key") ?? randomUUID();
  if (await JobRun.findOne({ runKey }).lean()) return success({ deduplicated: true });
  const run = await JobRun.create({ jobKey: "process-device-events", runKey, state: "started" });
  const due = await DeviceEvent.find({ state: "received", autoConfirmAt: { $ne: null, $lte: new Date() } }).sort({ autoConfirmAt: 1 }).limit(50).select("_id").lean() as { _id: unknown }[];
  const summary = { due: due.length, alertsCreated: 0, withoutConsent: 0, failed: 0 };
  for (const event of due) {
    try {
      const result = await autoConfirmEvent(String(event._id));
      if (result.outcome === "emergency-created") summary.alertsCreated++;
      if (result.outcome === "no-consent") summary.withoutConsent++;
    } catch { summary.failed++; }
  }
  // Unarmed events older than a day can never be confirmed (the API only accepts events from the last 24 hours).
  await DeviceEvent.updateMany({ state: "received", autoConfirmAt: null, createdAt: { $lt: new Date(Date.now() - 24 * 3600_000) } }, { $set: { state: "expired", resolvedAt: new Date() } });
  await JobRun.updateOne({ _id: run._id }, { $set: { state: "succeeded", completedAt: new Date(), resultSummary: summary } });
  return success(summary);
}

export const maxDuration = 60;
export const GET = (request: NextRequest) => runJob("process-device-events", request, () => handler(request));
export const POST = GET;
