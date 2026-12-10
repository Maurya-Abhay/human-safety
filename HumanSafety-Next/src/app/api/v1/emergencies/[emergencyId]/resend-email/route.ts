import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { AuditLog, Emergency, EmergencyRecipient, NotificationOutbox, TrustedContact } from "@/server/db/models";
import { flushOutboxSoon } from "@/server/notifications/outbox";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { emailDeliveryConfigured } from "@/server/email/mailer";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";
import { env } from "@/lib/env";

export const POST = route<{ emergencyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "emergency-email-resend", limit: 5 } });
  if (!emailDeliveryConfigured()) throw new HttpError(503, "EMAIL_DELIVERY_UNAVAILABLE", "Email delivery is not configured.");

  const emergencyId = objectId((await params).emergencyId, "Emergency");
  const emergency = await Emergency.findOne({
    _id: emergencyId,
    ownerId: ctx.userId,
    state: { $in: ["created", "active"] },
    publicShareRevokedAt: null,
  }).select("category publicShareExpiresAt").lean() as { _id: unknown; category: string; publicShareExpiresAt?: Date | null } | null;
  if (!emergency) throw new HttpError(404, "NOT_FOUND", "An active emergency was not found.");

  const contacts = await TrustedContact.find({
    ownerId: ctx.userId,
    state: "active",
    consent: true,
    emailConsent: true,
    emailVerifiedAt: { $ne: null },
  }).select("+contactEmailEncrypted contactUserId").limit(20).lean() as { _id: unknown; contactEmailEncrypted?: string; contactUserId?: unknown; name: string }[];
  const recipients = contacts.filter((contact) => Boolean(contact.contactEmailEncrypted));
  if (!recipients.length) throw new HttpError(409, "NO_EMAIL_CONSENT", "No active trusted contact has confirmed an email address for safety alerts.");

  let base: URL;
  try {
    base = new URL(env.NEXT_PUBLIC_APP_URL);
  } catch {
    throw new HttpError(503, "SECURE_APP_URL_REQUIRED", "The public emergency link is not configured.");
  }
  if (!(base.protocol === "https:" || base.hostname === "localhost" || base.hostname === "127.0.0.1")) {
    throw new HttpError(503, "SECURE_APP_URL_REQUIRED", "A secure public application URL is required for email links.");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60_000);
  const stored = await Emergency.updateOne(
    { _id: emergencyId, ownerId: ctx.userId, state: { $in: ["created", "active"] }, publicShareRevokedAt: null },
    { $push: { publicShareAdditionalTokens: { $each: [{ hash: tokenHash, expiresAt }], $slice: -20 } },
      $set: { publicShareExpiresAt: emergency.publicShareExpiresAt ?? expiresAt } },
  );
  if (stored.matchedCount !== 1) throw new HttpError(409, "EMERGENCY_ENDED", "This emergency has ended; the location link cannot be resent.");

  const link = new URL(`/emergency/${token}`, base).toString();
  const idempotencyPrefix = `emergency-email-resend:${emergencyId}:${randomUUID()}:`;
  for (const contact of recipients) {
    const email = decryptSecret(contact.contactEmailEncrypted!);
    const emailHash = createHash("sha256").update(email).digest("hex");
    const message = `HumanSafety safety alert update: ${ctx.user.displayName} resent the latest emergency details.\n\nView the emergency details and latest shared location (link expires in 24 hours): ${link}\n\nThis alert does not confirm that emergency services have been dispatched. Contact the person directly if appropriate.`;
    const idempotencyKey = `${idempotencyPrefix}${contact._id}`;
    const outbox = await NotificationOutbox.create({
      idempotencyKey,
      channel: "email",
      recipientHash: emailHash,
      recipientEncrypted: encryptSecret(email),
      messageEncrypted: encryptSecret(message),
      templateKey: "emergency-event",
      state: "queued",
    });
    await EmergencyRecipient.create({
      emergencyId,
      recipientType: contact.contactUserId ? "user" : "external",
      recipientId: contact.contactUserId ?? null,
      trustedContactId: contact._id,
      channel: "email",
      destinationHash: emailHash,
      state: "queued",
      outboxId: outbox._id,
    });
  }
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "emergency.email_resent",
    resourceType: "emergency",
    resourceId: String(emergencyId),
    requestId: ctx.requestId,
    metadata: { queued: recipients.length },
  });
  flushOutboxSoon(idempotencyPrefix);
  return success({ queued: recipients.length, expiresAt: expiresAt.toISOString() }, ctx.requestId);
});
