import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, TrustedContact } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";
import { assertTrustedContactEmailReady, queueTrustedContactInvitation } from "@/server/mobile/trusted-contact-email";
import { flushOutboxSoon } from "@/server/notifications/outbox";

type Params = { contactId: string };

export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, z.object({
    name: z.string().trim().min(2).max(100).optional(),
    relationship: z.string().trim().max(100).optional(),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).nullable().optional(),
  }));
  const id = objectId((await params).contactId, "Contact");
  const item = await TrustedContact.findOne({ _id: id, ownerId: ctx.userId, state: { $ne: "removed" } })
    .select("+contactEmailHash +contactEmailEncrypted").lean() as {
      _id: unknown; name: string; relationship: string; contactEmailHash?: string; contactEmailEncrypted?: string; emailConsent?: boolean; emailVerifiedAt?: Date | null;
    } | null;
  if (!item) throw new HttpError(404, "NOT_FOUND", "Trusted contact not found.");

  const set: Record<string, unknown> = {};
  const unset: Record<string, ""> = {};
  if (body.name !== undefined) set.name = body.name;
  if (body.relationship !== undefined) set.relationship = body.relationship;
  const emailChanged = Object.hasOwn(body, "email") && (body.email === null
    ? Boolean(item.contactEmailEncrypted)
    : Boolean(body.email && createHash("sha256").update(body.email).digest("hex") !== item.contactEmailHash));
  if (emailChanged && body.email) {
    assertTrustedContactEmailReady();
    const emailHash = createHash("sha256").update(body.email).digest("hex");
    if (await TrustedContact.exists({ ownerId: ctx.userId, contactEmailHash: emailHash, _id: { $ne: id }, state: { $ne: "removed" } })) {
      throw new HttpError(409, "CONTACT_EMAIL_EXISTS", "This email address is already assigned to one of your trusted contacts.");
    }
    set.contactEmailHash = emailHash;
    set.contactEmailEncrypted = encryptSecret(body.email);
    set.emailConsent = false;
    set.emailVerifiedAt = null;
    unset.emailInviteTokenHash = "";
    unset.emailInviteExpiresAt = "";
  } else if (emailChanged) {
    unset.contactEmailHash = "";
    unset.contactEmailEncrypted = "";
    unset.emailInviteTokenHash = "";
    unset.emailInviteExpiresAt = "";
    set.emailConsent = false;
    set.emailVerifiedAt = null;
  }
  if (Object.keys(set).length || Object.keys(unset).length) {
    const result = await TrustedContact.updateOne({ _id: id, ownerId: ctx.userId, state: { $ne: "removed" } }, {
      ...(Object.keys(set).length ? { $set: set } : {}),
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    });
    if (result.matchedCount !== 1) throw new HttpError(404, "NOT_FOUND", "Trusted contact not found.");
  }

  if (emailChanged && body.email) {
    await queueTrustedContactInvitation({
      contactId: String(item._id),
      email: body.email,
      contactName: body.name ?? item.name,
      relationship: body.relationship ?? item.relationship,
      ownerName: ctx.user.displayName,
    });
    flushOutboxSoon(`trusted-contact-invite:${item._id}:`);
  }
  if (Object.keys(set).length || Object.keys(unset).length) {
    await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "trusted_contact.updated", resourceType: "trusted_contact", resourceId: String(id), requestId: ctx.requestId });
  }
  return success({
    id: String(item._id),
    name: body.name ?? item.name,
    relationship: body.relationship ?? item.relationship,
    email: emailChanged ? body.email : item.contactEmailEncrypted ? decryptSecret(item.contactEmailEncrypted) : null,
    emailConsent: emailChanged ? false : Boolean(item.emailConsent),
    emailDelivery: emailChanged && body.email ? "queued" : emailChanged ? "cleared" : "unchanged",
  }, ctx.requestId);
});

/** Ends the relationship and consent immediately; the contact is excluded from future alerts and location shares. */
export const DELETE = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).contactId, "Contact");
  const item = await TrustedContact.findOneAndUpdate({ _id: id, ownerId: ctx.userId, state: { $ne: "removed" } }, { $set: { state: "removed", consent: false } });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Trusted contact not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "trusted_contact.removed", resourceType: "trusted_contact", resourceId: String(id), requestId: ctx.requestId });
  return success({ removed: true }, ctx.requestId);
});
