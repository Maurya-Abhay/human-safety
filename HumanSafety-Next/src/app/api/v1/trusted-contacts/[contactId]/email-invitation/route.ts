import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { AuditLog, TrustedContact } from "@/server/db/models";
import { flushOutboxSoon } from "@/server/notifications/outbox";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { decryptSecret } from "@/server/security/mfa";
import { assertTrustedContactEmailReady, queueTrustedContactInvitation } from "@/server/mobile/trusted-contact-email";

export const POST = route<{ contactId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "contact-email-invitation", limit: 5 } });
  assertTrustedContactEmailReady();
  const contactId = objectId((await params).contactId, "Contact");
  const contact = await TrustedContact.findOne({
    _id: contactId,
    ownerId: ctx.userId,
    state: { $in: ["invited", "active"] },
    emailConsent: { $ne: true },
  }).select("+contactEmailEncrypted").lean() as {
    _id: unknown; name: string; relationship: string; contactEmailEncrypted?: string;
  } | null;
  if (!contact) throw new HttpError(404, "NOT_FOUND", "An unaccepted contact invitation with an email address was not found.");
  if (!contact.contactEmailEncrypted) throw new HttpError(422, "EMAIL_REQUIRED", "Add an email address before resending the invitation.");

  const email = decryptSecret(contact.contactEmailEncrypted);
  const invitation = await queueTrustedContactInvitation({
    contactId: String(contact._id),
    email,
    contactName: contact.name,
    relationship: contact.relationship,
    ownerName: ctx.user.displayName,
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "trusted_contact.email_invitation_resent",
    resourceType: "trusted_contact",
    resourceId: String(contact._id),
    requestId: ctx.requestId,
  });
  flushOutboxSoon(`trusted-contact-invite:${contact._id}:`);
  return success({ id: String(contact._id), delivery: "queued", expiresAt: invitation.expiresAt }, ctx.requestId);
});
