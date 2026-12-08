import "server-only";
import { createHash } from "node:crypto";
import { env } from "@/lib/env";
import { NotificationOutbox, TrustedContact, User } from "@/server/db/models";
import { notifyUser, renderNotificationTemplate } from "@/server/notifications/notify";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Tells a person's consenting trusted contacts something (for example a missed check-in). Registered contacts get an
 * in-app notice and push; others get an SMS when SMS is configured. Idempotent per `keyPrefix`. Returns how many
 * contacts were reached by a queued message: queued is not delivered.
 */
export async function alertTrustedContacts(ownerId: string, input: { keyPrefix: string; type: string; title: string; message: string; pushBody: string; templateKey: string; templateVariables?: Record<string, string | number>; data?: Record<string, string> }) {
  const contacts = await TrustedContact.find({ ownerId, state: "active", consent: true }).select("+externalPhoneEncrypted").limit(20).lean() as any[];
  const registeredIds = contacts.map((c) => c.contactUserId).filter(Boolean);
  const registered = registeredIds.length ? await User.find({ _id: { $in: registeredIds }, status: "active" }).select("_id phone").lean() as any[] : [];
  const byId = new Map(registered.map((u) => [String(u._id), u]));
  const smsReady = env.SMS_PROVIDER === "twilio" && Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER);
  let reached = 0;

  for (const contact of contacts) {
    let phone = "";
    if (contact.contactUserId) {
      const person = byId.get(String(contact.contactUserId));
      if (!person) continue;
      await notifyUser(String(person._id), { type: input.type, title: input.title, body: input.message, data: input.data, pushBody: input.pushBody, templateKey: input.templateKey, templateVariables: input.templateVariables });
      reached++;
      continue; // a registered contact is reached in-app; SMS is reserved for people without the app
    }
    if (!contact.externalPhoneEncrypted || !smsReady) continue;
    try { phone = decryptSecret(contact.externalPhoneEncrypted); } catch { continue; }
    const key = `${input.keyPrefix}:${contact._id}:sms`;
    const text = await renderNotificationTemplate(input.templateKey, "sms", input.templateVariables ?? {}, { subject: "", body: input.message });
    await NotificationOutbox.updateOne(
      { idempotencyKey: key },
      { $setOnInsert: { idempotencyKey: key, channel: "sms", recipientHash: createHash("sha256").update(phone).digest("hex"), recipientEncrypted: encryptSecret(phone), messageEncrypted: encryptSecret(text.body), templateKey: input.templateKey, state: "queued" } },
      { upsert: true },
    );
    reached++;
  }
  return reached;
}
