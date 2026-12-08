import "server-only";
import { after } from "next/server";
import { NotificationDelivery, NotificationOutbox, EmergencyRecipient, Device } from "@/server/db/models";
import { decryptSecret } from "@/server/security/mfa";
import { sendSmsMessage } from "@/server/sms/twilio";
import { EmailDeliveryError, sendTransactionalEmail } from "@/server/email/mailer";
import { renderNotificationEmailHtml } from "@/server/email/notification-html";
import { PushError, sendFcm } from "@/server/push/fcm";
import { pushTokenHash } from "@/server/auth/tokens";
import { renderNotificationTemplate } from "@/server/notifications/notify";
import { sendVoiceCall } from "@/server/voice/twilio";

export type OutboxOptions = {
  /** Stop picking up new items after this many milliseconds so a serverless function never overruns. */
  maxMs?: number;
  limit?: number;
  /** Only process items whose idempotency key starts with this prefix (used to send one emergency immediately). */
  keyPrefix?: string;
  /** Also recover items left in "sending" by a crashed run. The scheduled job does this; inline flushes do not. */
  recoverStale?: boolean;
};

/**
 * Sends queued SMS / email / push. At-least-once: every item is claimed atomically before it is sent, failures back off
 * and retry up to five times, and a provider "accepted" is recorded as `sent`, never as delivered.
 */
export async function processOutbox(options: OutboxOptions = {}) {
  const { maxMs = 45_000, limit = 25, keyPrefix, recoverStale = false } = options;
  let recovered = 0;
  if (recoverStale) {
    const stale = await NotificationOutbox.updateMany({ state: "sending", updatedAt: { $lt: new Date(Date.now() - 5 * 60_000) } }, { $set: { state: "queued", nextAttemptAt: new Date() } });
    recovered = stale.modifiedCount;
  }
  const startedAt = Date.now();
  const filter: Record<string, unknown> = { state: "queued", $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: new Date() } }] };
  if (keyPrefix) filter.idempotencyKey = { $regex: `^${keyPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}` };
  const items = await NotificationOutbox.find(filter).select("+recipientEncrypted +messageEncrypted").limit(limit).lean();
  let processed = 0;
  let failed = 0;
  // Emergencies go out in parallel: each item is claimed atomically, so concurrency cannot double-send.
  const work = async (item: (typeof items)[number]) => {
    if (Date.now() - startedAt > maxMs) return;
    const claimed = await NotificationOutbox.updateOne({ _id: item._id, state: "queued" }, { $set: { state: "sending" }, $inc: { attempts: 1 } });
    if (claimed.modifiedCount !== 1) return;
    const attempt = item.attempts + 1;
    try {
      const recipient = decryptSecret(item.recipientEncrypted);
      const message = decryptSecret(item.messageEncrypted);
      let provider = "";
      let providerId = "";
      if (item.channel === "sms") {
        provider = "twilio";
        providerId = (await sendSmsMessage(recipient, message)).id;
      } else if (item.channel === "email") {
        provider = "resend";
        const defaultSubject = item.templateKey === "emergency-event"
          ? "HumanSafety emergency update"
          : item.templateKey === "trusted-contact-invitation"
            ? "Trusted contact invitation from HumanSafety"
            : "HumanSafety notification";
        const content = await renderNotificationTemplate(item.templateKey, "email", {}, {
          subject: defaultSubject,
          body: message,
        });
        const requiredLink = message.match(/https?:\/\/\S+/)?.[0];
        const body = requiredLink && !content.body.includes(requiredLink)
          ? `${content.body}\n\nOpen the HumanSafety link: ${requiredLink}`
          : content.body;
        const invitationUrl = item.templateKey === "trusted-contact-invitation" ? requiredLink : undefined;
        providerId = (await sendTransactionalEmail({
          to: recipient,
          subject: content.subject,
          text: body,
          html: renderNotificationEmailHtml(body, invitationUrl),
        })).id;
      } else if (item.channel === "push") {
        provider = "fcm";
        const token = recipient.replace(/^fcm:/, "");
        try {
          providerId = (await sendFcm(token, JSON.parse(message))).id;
        } catch (pushError) {
          if (pushError instanceof PushError && pushError.code === "PUSH_TOKEN_INVALID") {
            await Device.updateMany({ pushTokenHash: pushTokenHash(token) }, { $set: { pushProvider: "none" }, $unset: { pushTokenEncrypted: "", pushTokenHash: "" } });
            await NotificationOutbox.updateOne({ _id: item._id }, { $set: { state: "cancelled" } });
            await NotificationDelivery.create({ outboxId: item._id, provider, state: "failed", attempts: attempt, errorCode: "PUSH_TOKEN_INVALID", lastAttemptAt: new Date() });
            failed++;
            return;
          }
          throw pushError;
        }
      } else if (item.channel === "voice") {
        provider = "twilio-voice";
        providerId = (await sendVoiceCall(recipient)).id;
      } else {
        throw new Error(`Unsupported notification channel: ${item.channel}`);
      }
      await NotificationOutbox.updateOne({ _id: item._id }, { $set: { state: "sent", providerId } });
      await NotificationDelivery.create({ outboxId: item._id, provider, providerId, state: "sent", attempts: attempt, lastAttemptAt: new Date() });
      await EmergencyRecipient.updateMany({ outboxId: item._id, state: { $in: ["queued", "sending"] } }, { $set: { state: "sent", providerId } });
      processed++;
    } catch (error) {
      const retry = attempt < 5;
      const errorCode = error instanceof PushError || error instanceof EmailDeliveryError
        ? error.code
        : error instanceof Error ? error.name : "PROVIDER_ERROR";
      // Emergency traffic retries quickly (30 s, 60 s, 2 min, 4 min); everything else backs off up to an hour.
      const emergency = Boolean(keyPrefix?.startsWith("emergency:")) || String(item.idempotencyKey).startsWith("emergency:");
      const delayMs = emergency ? Math.min(240, 15 * 2 ** attempt) * 1000 : Math.min(60, 2 ** attempt) * 60_000;
      await NotificationOutbox.updateOne({ _id: item._id }, { $set: { state: retry ? "queued" : "failed", nextAttemptAt: retry ? new Date(Date.now() + delayMs) : null } });
      await NotificationDelivery.create({ outboxId: item._id, provider: item.channel, state: "failed", attempts: attempt, errorCode, lastAttemptAt: new Date() });
      if (!retry) await EmergencyRecipient.updateMany({ outboxId: item._id, state: { $in: ["queued", "sending"] } }, { $set: { state: "failed" } });
      failed++;
    }
  };
  await Promise.all(items.map(work));
  return { processed, failed, recovered };
}

export function flushOutboxSoon(keyPrefix: string) {
  const run = () => processOutbox({ keyPrefix, limit: 25, maxMs: 20_000 })
    .catch((error) => console.error("Immediate outbox flush failed", error instanceof Error ? error.name : "unknown"));
  try { after(run); } catch { void run(); }
}
