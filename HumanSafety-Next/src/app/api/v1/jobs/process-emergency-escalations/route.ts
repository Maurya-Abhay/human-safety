import type { NextRequest } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { Emergency, EmergencyRecipient, JobRun, NotificationOutbox, TrustedContact, User } from "@/server/db/models";
import { runJob } from "@/server/jobs";
import { notificationChannelEnabled, notifyUser, renderNotificationTemplate } from "@/server/notifications/notify";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";
import { getSettingNumber } from "@/server/settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
const MAX_LEVEL = 2;

/**
 * Follow-up for emergencies nobody has acknowledged. Each emergency is claimed per level before anything is sent, so
 * repeated or overlapping runs never double-notify. Registered contacts are followed up in-app/push; others by SMS
 * when SMS is configured. The owner is told honestly when no one has responded: HumanSafety cannot dispatch help.
 */
async function handler(request: NextRequest) {
  await connectDb();
  const runKey = request.headers.get("x-job-run-key") ?? randomUUID();
  if (await JobRun.findOne({ runKey }).lean()) return success({ deduplicated: true });
  const run = await JobRun.create({ jobKey: "process-emergency-escalations", runKey, state: "started" });

  const smsReady = env.SMS_PROVIDER === "twilio" && Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER);
  const now = new Date();
  const cutoff = new Date(now.getTime() - (await getSettingNumber("escalation.firstDelayMinutes")) * 60_000);
  const emergencies = await Emergency.find({ state: "active", createdAt: { $lte: cutoff }, escalationLevel: { $lt: MAX_LEVEL }, $or: [{ lastEscalatedAt: null }, { lastEscalatedAt: { $lte: cutoff } }] }).sort({ createdAt: 1 }).limit(100).lean() as any[];
  const summary = { claimedEmergencies: 0, inAppFollowUps: 0, smsFollowUps: 0, ownersWarned: 0, smsProviderConfigured: smsReady, publicEmergencyDispatch: false };

  for (const emergency of emergencies) {
    const previousLevel = emergency.escalationLevel ?? 0;
    const level = previousLevel + 1;
    const claim = await Emergency.updateOne(
      { _id: emergency._id, state: "active", escalationLevel: previousLevel, $or: [{ lastEscalatedAt: null }, { lastEscalatedAt: { $lte: cutoff } }] },
      { $set: { escalationLevel: level, lastEscalatedAt: now } },
    );
    if (claim.modifiedCount !== 1) continue;
    summary.claimedEmergencies++;

    const [owner, recipients, acknowledged] = await Promise.all([
      User.findById(emergency.ownerId).select("displayName").lean() as Promise<any>,
      EmergencyRecipient.find({ emergencyId: emergency._id, state: { $in: ["queued", "sending", "sent", "provider-delivered"] } }).select("+destinationHash recipientType recipientId channel").lean() as Promise<any[]>,
      EmergencyRecipient.countDocuments({ emergencyId: emergency._id, state: "acknowledged" }),
    ]);
    const name = owner?.displayName ?? "your trusted contact";

    if (recipients.length) {
      const contacts = await TrustedContact.find({ ownerId: emergency.ownerId, state: "active", consent: true }).select("+externalPhoneHash +externalPhoneEncrypted").lean() as any[];
      const userIds = contacts.map((c) => c.contactUserId).filter(Boolean);
      const users = userIds.length ? await User.find({ _id: { $in: userIds }, status: "active" }).select("_id phone").lean() as any[] : [];
      const userById = new Map(users.map((u) => [String(u._id), u]));
      const text = `HumanSafety follow-up: ${name} created a safety alert that has not been acknowledged yet. Please check on them if appropriate. This does not mean emergency services were contacted.`;

      for (const recipient of recipients) {
        const contact = contacts.find((c) => recipient.recipientType === "user" ? String(c.contactUserId ?? "") === String(recipient.recipientId ?? "") : Boolean(c.externalPhoneHash && recipient.destinationHash && c.externalPhoneHash === recipient.destinationHash));
        if (!contact) continue;
        if (contact.contactUserId && recipient.channel === "in-app") {
          await notifyUser(String(contact.contactUserId), { type: "emergency.followup", title: `${name} still needs a response`, body: text, data: { emergencyId: String(emergency._id), level: String(level) }, pushBody: "A safety alert is still waiting for a response." });
          summary.inAppFollowUps++;
        }
        if (recipient.channel === "in-app") continue;
        if (!smsReady) continue;
        let phone = "";
        if (contact.contactUserId) phone = userById.get(String(contact.contactUserId))?.phone ?? "";
        else if (contact.externalPhoneEncrypted) { try { phone = decryptSecret(contact.externalPhoneEncrypted); } catch { phone = ""; } }
        if (!phone) continue;
        if (contact.contactUserId && !(await notificationChannelEnabled(String(contact.contactUserId), "emergency.followup", "sms"))) continue;
        const key = `emergency:${emergency._id}:${contact._id}:escalation:${level}`;
        const smsText = await renderNotificationTemplate("emergency-escalation", "sms", { name, level }, { subject: "", body: text });
        const outbox = await NotificationOutbox.findOneAndUpdate(
          { idempotencyKey: key },
          { $setOnInsert: { idempotencyKey: key, channel: "sms", recipientHash: createHash("sha256").update(phone).digest("hex"), recipientEncrypted: encryptSecret(phone), messageEncrypted: encryptSecret(smsText.body), templateKey: "emergency-escalation", state: "queued", attempts: 0, nextAttemptAt: now } },
          { upsert: true, new: true },
        );
        await EmergencyRecipient.updateOne({ _id: recipient._id }, { $set: { state: "queued", outboxId: outbox._id } });
        summary.smsFollowUps++;
      }
    }

    if (acknowledged === 0) {
      await notifyUser(String(emergency.ownerId), {
        type: "emergency.unacknowledged", title: "No contact has responded yet",
        body: "None of your trusted contacts has confirmed seeing your alert. HumanSafety cannot send police, ambulance or other emergency services. If you need urgent help, call your local emergency number now.",
        data: { emergencyId: String(emergency._id) }, pushBody: "No contact has responded to your alert. Open the app.",
      });
      summary.ownersWarned++;
    }
  }

  await JobRun.updateOne({ _id: run._id }, { $set: { state: "succeeded", completedAt: new Date(), resultSummary: summary } });
  return success(summary);
}

// Vercel Pro allows up to 300s; the outbox and escalation jobs stop themselves well inside this budget.
export const maxDuration = 60;

export const GET = (request: NextRequest) => runJob("process-emergency-escalations", request, () => handler(request));
export const POST = GET;
