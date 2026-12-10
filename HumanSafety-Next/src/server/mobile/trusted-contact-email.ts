import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { emailDeliveryConfigured } from "@/server/email/mailer";
import { NotificationOutbox, TrustedContact } from "@/server/db/models";
import { encryptSecret } from "@/server/security/mfa";
import { HttpError } from "@/lib/errors";

export function assertTrustedContactEmailReady() {
  if (!emailDeliveryConfigured()) {
    throw new HttpError(503, "EMAIL_DELIVERY_UNAVAILABLE", "Email delivery is not configured for the selected provider.");
  }
  const base = new URL(env.NEXT_PUBLIC_APP_URL);
  if (!(base.protocol === "https:" || base.hostname === "localhost" || base.hostname === "127.0.0.1")) {
    throw new HttpError(503, "SECURE_APP_URL_REQUIRED", "A secure public application URL is required for email links.");
  }
}

export async function queueTrustedContactInvitation(input: {
  contactId: string;
  email: string;
  contactName: string;
  relationship: string;
  ownerName: string;
}) {
  assertTrustedContactEmailReady();
  const base = new URL(env.NEXT_PUBLIC_APP_URL);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000);
  const contact = await TrustedContact.updateOne(
    { _id: input.contactId, state: { $in: ["invited", "active"] }, contactEmailHash: createHash("sha256").update(input.email).digest("hex") },
    { $set: { emailInviteTokenHash: tokenHash, emailInviteExpiresAt: expiresAt } },
  );
  if (contact.matchedCount !== 1) throw new Error("Trusted contact changed before the email invitation could be queued.");

  const invitationUrl = new URL(`/trusted-contact-invite/${token}`, base).toString();
  const message = [
    `Hello ${input.contactName},`,
    `${input.ownerName} invited you to be a trusted contact (${input.relationship}) on HumanSafety.`,
    "Open the link to review the invitation and explicitly accept or decline. You will not receive safety alerts unless you accept.",
    `Review invitation: ${invitationUrl}`,
    "This link expires in 7 days and can be used once.",
  ].join("\n\n");
  const idempotencyKey = `trusted-contact-invite:${input.contactId}:${randomUUID()}`;
  await NotificationOutbox.create({
    idempotencyKey,
    channel: "email",
    recipientHash: createHash("sha256").update(input.email).digest("hex"),
    recipientEncrypted: encryptSecret(input.email),
    messageEncrypted: encryptSecret(message),
    templateKey: "trusted-contact-invitation",
    state: "queued",
  });
  return { idempotencyKey, expiresAt: expiresAt.toISOString() };
}
