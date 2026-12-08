import type { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { CheckIn, FamilyMember, JobRun, User } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { runJob } from "@/server/jobs";
import { alertTrustedContacts } from "@/server/notifications/contacts";
import { notifyUser } from "@/server/notifications/notify";
import { getSettingNumber } from "@/server/settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
const BATCH = 200;
const REMIND_BEFORE_MS = 15 * 60_000;
const OPEN = ["scheduled", "reminded", "snoozed"];

/**
 * Moves check-ins through reminder, overdue and contact-alert. Each step claims one check-in atomically before it
 * notifies anyone, so overlapping or repeated runs never double-alert. A missed check-in is not proof of an emergency:
 * the person is told first, and contacts are told only after the grace period plus a delay with no answer.
 */
async function handler(request: NextRequest) {
  await connectDb();
  const runKey = request.headers.get("x-job-run-key") ?? randomUUID();
  if (await JobRun.findOne({ runKey }).lean()) return success({ deduplicated: true });
  const run = await JobRun.create({ jobKey: "check-in-scheduler", runKey, state: "started" });
  const now = new Date();
  const result = { reminded: 0, overdue: 0, contactsAlerted: 0, familyRecipientsAlerted: 0 };

  // 1. Reminder shortly before it is due.
  const dueSoon = await CheckIn.find({ state: "scheduled", dueAt: { $lte: new Date(now.getTime() + REMIND_BEFORE_MS) } }).select("ownerId title dueAt").sort({ dueAt: 1 }).limit(BATCH).lean() as any[];
  for (const item of dueSoon) {
    const claimed = await CheckIn.findOneAndUpdate({ _id: item._id, state: "scheduled" }, { $set: { state: "reminded", reminderSentAt: now } });
    if (!claimed) continue;
    await notifyUser(String(item.ownerId), { type: "checkin.reminder", title: "Check-in coming up", body: `Your check-in "${item.title}" is due soon. Open the app to confirm you are safe.`, data: { checkInId: String(item._id) }, pushBody: "A check-in is due soon." });
    result.reminded++;
  }

  // 2. Overdue once the grace period has also passed.
  const late = await CheckIn.find({
    state: { $in: OPEN }, dueAt: { $lt: now },
    $expr: { $lt: [{ $add: ["$dueAt", { $multiply: [{ $ifNull: ["$graceMinutes", 15] }, 60_000] }] }, now] },
  }).select("ownerId title").limit(BATCH).lean() as any[];
  for (const item of late) {
    const claimed = await CheckIn.findOneAndUpdate({ _id: item._id, state: { $in: OPEN } }, { $set: { state: "overdue", overdueAt: now } });
    if (!claimed) continue;
    await notifyUser(String(item.ownerId), { type: "checkin.missed", title: "You missed a check-in", body: `You have not confirmed "${item.title}". Open the app and tap “I'm safe”. If you chose family or trusted contacts, they may be notified after the delay.`, data: { checkInId: String(item._id) }, pushBody: "You missed a check-in. Please confirm you are safe." });
    result.overdue++;
  }

  // 3. Still unanswered after the delay: tell the person's trusted contacts (once).
  const delay = await getSettingNumber("checkin.contactAlertDelayMinutes");
  const unanswered = await CheckIn.find({ state: "overdue", contactsAlertedAt: null, overdueAt: { $lte: new Date(now.getTime() - delay * 60_000) } }).select("ownerId title familyId familyRecipientIds").limit(BATCH).lean() as any[];
  for (const item of unanswered) {
    const claimed = await CheckIn.findOneAndUpdate({ _id: item._id, state: "overdue", contactsAlertedAt: null }, { $set: { contactsAlertedAt: now } });
    if (!claimed) continue;
    const owner = await User.findOne({ _id: item.ownerId, status: "active" }).select("displayName").lean() as { displayName: string } | null;
    if (!owner) continue;
    const reached = await alertTrustedContacts(String(item.ownerId), {
      keyPrefix: `checkin-missed:${item._id}`, type: "checkin.contacts_alert", templateKey: "checkin-missed", templateVariables: { name: owner.displayName, title: item.title },
      title: `${owner.displayName} missed a check-in`,
      message: `HumanSafety: ${owner.displayName} missed a scheduled safety check-in and has not responded. This does not confirm an emergency. Please try to contact them.`,
      pushBody: "A trusted contact missed a check-in.", data: { checkInId: String(item._id), ownerId: String(item.ownerId) },
    });
    let familyReached = 0;
    if (item.familyId && item.familyRecipientIds?.length && await hasConsent(String(item.ownerId), "family-emergency-alerts")) {
      const activeMembers = await FamilyMember.find({
        familyId: item.familyId,
        userId: { $in: item.familyRecipientIds },
        state: "active",
        "familyAlertPreferences.checkIns": true,
      }).select("userId").limit(20).lean() as { userId: unknown }[];
      for (const member of activeMembers) {
        await notifyUser(String(member.userId), {
          type: "checkin.family_alert",
          title: `${owner.displayName} missed a check-in`,
          body: `${owner.displayName} missed a scheduled safety check-in and has not responded. This does not confirm an emergency. Please try to contact them.`,
          data: { checkInId: String(item._id), ownerId: String(item.ownerId) },
          pushBody: "A family member missed a check-in.",
        });
        familyReached++;
      }
    }
    await CheckIn.updateOne({ _id: item._id }, { $set: { contactsAlertedCount: reached + familyReached } });
    result.contactsAlerted += reached;
    result.familyRecipientsAlerted += familyReached;
  }

  await JobRun.updateOne({ _id: run._id }, { $set: { state: "succeeded", completedAt: new Date(), resultSummary: result } });
  return success({ processed: true, ...result });
}

// Vercel Pro allows up to 300s; the outbox and escalation jobs stop themselves well inside this budget.
export const maxDuration = 60;

export const GET = (request: NextRequest) => runJob("check-in-scheduler", request, () => handler(request));
export const POST = GET;
