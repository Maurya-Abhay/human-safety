import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { env } from "@/lib/env";
import { NotificationOutbox, TrustedContact, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { paginate, parseBody, route } from "@/server/mobile/http";
import { notifyUser, renderNotificationTemplate } from "@/server/notifications/notify";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";
import { entitlementsFor } from "@/server/entitlements";
import { assertTrustedContactEmailReady, queueTrustedContactInvitation } from "@/server/mobile/trusted-contact-email";
import { flushOutboxSoon } from "@/server/notifications/outbox";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
  relationship: z.string().trim().max(100).default("trusted-contact"),
});

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await paginate(TrustedContact, { ownerId: ctx.userId, state: { $ne: "removed" } }, request, "name relationship state consent voiceConsent contactUserId emailConsent emailVerifiedAt +contactEmailEncrypted", (x: any) => ({
    id: String(x._id),
    name: x.name,
    relationship: x.relationship,
    state: x.state,
    consent: x.consent,
    voiceConsent: Boolean(x.voiceConsent),
    registeredUser: Boolean(x.contactUserId),
    contactUserId: x.contactUserId ? String(x.contactUserId) : null,
    email: x.contactEmailEncrypted ? decryptSecret(x.contactEmailEncrypted) : null,
    emailConsent: Boolean(x.emailConsent),
    emailVerified: Boolean(x.emailVerifiedAt),
  })), ctx.requestId);
});

/**
 * Adds a person you trust. They are invited and only become active after they consent. An already-registered
 * person accepts in the app (in-app notice); an unregistered number gets an SMS invite when SMS is configured.
 */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "contact-create", limit: 10 } });
  const body = await parseBody(request, schema);
  if (body.email) assertTrustedContactEmailReady();
  if (body.phone === ctx.user.phone) throw new HttpError(422, "SELF_CONTACT_NOT_ALLOWED", "You cannot add your own number as a trusted contact.");
  const phoneHash = createHash("sha256").update(body.phone).digest("hex");
  if (await TrustedContact.exists({ ownerId: ctx.userId, externalPhoneHash: phoneHash, state: { $ne: "removed" } })) throw new HttpError(409, "CONTACT_EXISTS", "This number is already one of your trusted contacts.");
  const emailHash = body.email ? createHash("sha256").update(body.email).digest("hex") : null;
  if (emailHash && await TrustedContact.exists({ ownerId: ctx.userId, contactEmailHash: emailHash, state: { $ne: "removed" } })) throw new HttpError(409, "CONTACT_EMAIL_EXISTS", "This email address is already assigned to one of your trusted contacts.");
  if ((await TrustedContact.countDocuments({ ownerId: ctx.userId, state: { $in: ["invited", "active"] } })) >= entitlementsFor(ctx.user).maxTrustedContacts) throw new HttpError(409, "TOO_MANY_CONTACTS", `Your plan allows at most ${entitlementsFor(ctx.user).maxTrustedContacts} trusted contacts.`);

  const registered = await User.findOne({ phone: body.phone, status: "active" }).select("_id").lean() as { _id: unknown } | null;
  const contact = await TrustedContact.create({
    ownerId: ctx.userId,
    contactUserId: registered?._id ?? null,
    externalPhoneHash: phoneHash,
    externalPhoneEncrypted: encryptSecret(body.phone),
    ...(body.email && emailHash ? { contactEmailHash: emailHash, contactEmailEncrypted: encryptSecret(body.email) } : {}),
    name: body.name,
    relationship: body.relationship,
    state: "invited",
    consent: false,
  });

  let delivery = "pending";
  if (registered) {
    await notifyUser(String(registered._id), { type: "contact.invitation", title: "Trusted contact request", body: `${ctx.user.displayName} wants to add you as a trusted contact. Open the app to accept or decline.`, data: { contactId: String(contact._id) }, pushBody: "You have a trusted contact request." });
    delivery = "in-app-invitation";
  }
  if (env.SMS_PROVIDER === "twilio" && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER && !registered) {
    const fallback = `HumanSafety: ${body.name}, ${ctx.user.displayName} added you as a trusted-contact invite. Install HumanSafety and review the invitation before any safety updates are shared.`;
    const message = await renderNotificationTemplate("trusted-contact-invitation", "sms", { contactName: body.name, ownerName: ctx.user.displayName }, { subject: "", body: fallback });
    const key = `trusted-contact-invite:${contact._id}:sms`;
    await NotificationOutbox.updateOne({ idempotencyKey: key }, { $setOnInsert: { idempotencyKey: key, channel: "sms", recipientHash: phoneHash, recipientEncrypted: encryptSecret(body.phone), messageEncrypted: encryptSecret(message.body), templateKey: "trusted-contact-invitation", state: "queued" } }, { upsert: true });
    delivery = "sms-queued";
  }
  let emailDelivery: "not-provided" | "queued" = "not-provided";
  if (body.email) {
    await queueTrustedContactInvitation({
      contactId: String(contact._id),
      email: body.email,
      contactName: body.name,
      relationship: body.relationship,
      ownerName: ctx.user.displayName,
    });
    flushOutboxSoon(`trusted-contact-invite:${contact._id}:`);
    emailDelivery = "queued";
  }
  return success({ id: String(contact._id), name: contact.name, state: "invited", registeredUser: Boolean(registered), requiresAcceptance: true, delivery, emailDelivery }, ctx.requestId);
});
