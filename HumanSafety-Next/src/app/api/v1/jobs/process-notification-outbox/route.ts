import { runJob } from "@/server/jobs";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { connectDb } from "@/server/db/mongoose";
import { JobRun } from "@/server/db/models";
import { success } from "@/lib/http";
import { processOutbox } from "@/server/notifications/outbox";

async function handler(request: NextRequest) {
  await connectDb();
  const runKey = request.headers.get("x-job-run-key") ?? randomUUID();
  if (await JobRun.findOne({ runKey }).lean()) return success({ deduplicated: true });
  const run = await JobRun.create({ jobKey: "process-notification-outbox", runKey, state: "started" });
  const result = await processOutbox({ recoverStale: true, limit: 50 });
  await JobRun.updateOne({ _id: run._id }, { $set: { state: "succeeded", completedAt: new Date(), resultSummary: result } });
  return success(result);
}

// Vercel Pro allows up to 300s; the outbox and escalation jobs stop themselves well inside this budget.
export const maxDuration = 60;

export const GET = (request: NextRequest) => runJob("process-notification-outbox", request, () => handler(request));
export const POST = GET;
