import { runJob } from "@/server/jobs";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { connectDb } from "@/server/db/mongoose";
import { Session, OtpChallenge, RefreshToken, JobRun } from "@/server/db/models";
import { success } from "@/lib/http";

async function handler(request: NextRequest) {
  await connectDb();
  const runKey=request.headers.get("x-job-run-key")??randomUUID();
  if(await JobRun.findOne({runKey}).lean())return success({deduplicated:true});
  const run=await JobRun.create({jobKey:"expire-sessions-and-tokens",runKey,state:"started"});
  const now=new Date();
  const [sessions,otps,rotationResults]=await Promise.all([
    Session.deleteMany({expiresAt:{$lt:now}}),
    OtpChallenge.deleteMany({expiresAt:{$lt:now}}),
    RefreshToken.updateMany({graceExpiresAt:{$lte:now},rotationResultEncrypted:{$exists:true}},{$unset:{rotationResultEncrypted:""}}),
  ]);
  const summary={sessionsDeleted:sessions.deletedCount,otpsDeleted:otps.deletedCount,rotationResultsPurged:rotationResults.modifiedCount};
  await JobRun.updateOne({_id:run._id},{$set:{state:"succeeded",completedAt:new Date(),resultSummary:summary}});
  return success(summary);
}

// Vercel Pro allows up to 300s; the outbox and escalation jobs stop themselves well inside this budget.
export const maxDuration = 60;

export const GET = (request: NextRequest) => runJob("expire-sessions-and-tokens", request, () => handler(request));
export const POST = GET;
