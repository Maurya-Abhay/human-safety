import { appUrl } from "@/lib/app-url";
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { after } from "next/server";
import { Emergency, EmergencyRecipient, FamilyMember, NotificationOutbox, SosPreference, TrustedContact, User } from "@/server/db/models";
import { entitlementsFor } from "@/server/entitlements";
import { hasConsent } from "@/server/mobile/consent";
import { closeLinkedOrganizationRequests, dispatchSosToAllowedOrganizations, recordEmergencyDispatch, type OrgDispatchResult } from "@/server/mobile/org-dispatch";
import { notificationChannelEnabled, notifyUser, renderNotificationTemplate } from "@/server/notifications/notify";
import { processOutbox } from "@/server/notifications/outbox";
import { decryptSecret, encryptSecret } from "@/server/security/mfa";
import { voiceCallsConfigured } from "@/server/voice/twilio";
import { isVoiceAlertEligible } from "@/server/mobile/voice-alert-policy";
import { cancelPendingVoiceCallsForEmergency } from "@/server/mobile/voice-alerts";
import { emailDeliveryConfigured } from "@/server/email/mailer";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type EmergencyInput = {
  category: "medical" | "accident" | "personal-safety" | "family" | "vehicle" | "unsafe" | "other";
  note?: string;
  locationSnapshot?: { lat: number; lng: number; accuracy?: number; capturedAt?: string };
  triggerSource?: "manual" | "hardware" | "crash" | "fall" | "check-in";
};

export type EmergencyResult = { id: string; state: string; recipientCount: number; emailQueued?: number; deliveryStatus: string; voiceCallStatus?: "off" | "provider-unavailable" | "queued" | "no-eligible-contacts"; organizations?: OrgDispatchResult; repeated?: boolean };

const mapsLink = (lat: number, lng: number) => `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`;

/**
 * Sends queued messages right after the response, so an SOS does not wait for the next scheduled job. Anything that fails stays
 * queued and is retried by the scheduled job and by the outbox's own back-off.
 */
function flushSoon() {
  const run = () => processOutbox({ limit: 60, maxMs: 20_000 }).catch((error) => console.error("Immediate outbox flush failed", error instanceof Error ? error.name : "unknown"));
  try { after(run); } catch { void run(); }
}

/**
 * Creates the emergency and alerts, in parallel: (1) the person's consenting trusted contacts, (2) the organizations the person
 * pre-approved for SOS and that are near the location. Queued is not delivered: SMS status comes from the provider, and a
 * registered contact also gets an in-app (and push) alert. Nothing here contacts emergency services.
 */
export async function createEmergency(owner: { id: string; displayName?: string; vipActive?: boolean }, input: EmergencyInput, idempotencyKey: string): Promise<EmergencyResult> {
  const existing = await Emergency.findOne({ ownerId: owner.id, idempotencyKey }).lean() as any;
  if (existing) return { id: String(existing._id), state: existing.state, recipientCount: 0, deliveryStatus: "already-created", repeated: true };

  const publicToken = randomBytes(32).toString("base64url");
  const publicTokenHash = createHash("sha256").update(publicToken).digest("hex");
  const publicShareExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const shareBase = appUrl();
  let shareUrl = "";
  if (shareBase) {
    try {
      const base = new URL(shareBase);
      if (base.protocol === "https:" || base.hostname === "localhost" || base.hostname === "127.0.0.1") {
        shareUrl = new URL(`/emergency/${publicToken}`, base).toString();
      }
    } catch { /* A missing or invalid public URL must not block an SOS. */ }
  }

  const snapshot = input.locationSnapshot ? { ...input.locationSnapshot, capturedAt: input.locationSnapshot.capturedAt ? new Date(input.locationSnapshot.capturedAt) : new Date() } : undefined;
  const event = await Emergency.create({ ownerId: owner.id, category: input.category, note: input.note, locationSnapshot: snapshot, lastLocationAt: snapshot?.capturedAt ?? null, triggerSource: input.triggerSource ?? "manual", state: "active", idempotencyKey, publicShareTokenHash: publicTokenHash, publicShareExpiresAt, publicShareRevokedAt: null });

  const prefs = await SosPreference.findOne({ userId: owner.id }).select("customMessage voiceAlertsEnabled").lean() as { customMessage?: string; voiceAlertsEnabled?: boolean } | null;
  const voiceConfigured = voiceCallsConfigured();
  const voiceOwnerConsent = Boolean(prefs?.voiceAlertsEnabled && await hasConsent(owner.id, "voice-emergency-calls"));
  const custom = entitlementsFor(owner).customSosMessage && prefs?.customMessage?.trim() ? ` Message from them: "${prefs.customMessage.trim().replace(/[\r\n]+/g, " ")}"` : "";
  const where = snapshot ? ` Last known location: ${mapsLink(snapshot.lat, snapshot.lng)}` : "";
  const share = shareUrl ? ` Emergency details and latest shared location (link expires in 24 hours): ${shareUrl}` : "";

  const contacts = await TrustedContact.find({ ownerId: owner.id, state: "active", consent: true })
    .select("+externalPhoneEncrypted +externalPhoneHash +contactEmailEncrypted voiceConsent emailConsent").lean() as any[];
  const registeredIds = contacts.map((c) => c.contactUserId).filter(Boolean);
  const registered = registeredIds.length ? await User.find({ _id: { $in: registeredIds }, status: "active" }).select("_id phone displayName").lean() as any[] : [];
  const registeredById = new Map(registered.map((u) => [String(u._id), u]));
  const name = owner.displayName ?? "A trusted contact";
  const reason = input.triggerSource === "crash" ? "a possible crash was detected and they did not respond" : input.triggerSource === "fall" ? "a possible fall was detected and they did not respond" : `an emergency event (${input.category})`;
  const message = `HumanSafety safety alert: ${name} created ${reason}.${where}${custom} This alert does not confirm that emergency services have been dispatched. Please contact the person directly if appropriate.${share}`;
  const smsText = await renderNotificationTemplate("emergency-event", "sms", { name, category: input.category }, { subject: "", body: message });
  const smsBody = smsText.body === message ? message : `${smsText.body}${where}${share}`;
  let queued = 0;
  let emailQueued = 0;
  let voiceQueued = 0;

  for (const contact of contacts) {
    let phone = "";
    const recipientType: "user" | "external" = contact.contactUserId ? "user" : "external";
    const recipientId = contact.contactUserId ?? null;
    let person: any;
    let smsAllowed = true;
    if (contact.contactUserId) {
      person = registeredById.get(String(contact.contactUserId));
      if (!person?.phone) continue;
      phone = person.phone;
      // The in-app row is what lets this contact read the alert and answer it (seen / safe / needs help).
      await EmergencyRecipient.findOneAndUpdate(
        { emergencyId: event._id, recipientId, channel: "in-app" },
        { $setOnInsert: { emergencyId: event._id, recipientType, recipientId, channel: "in-app", state: "sent" } },
        { upsert: true },
      );
      await notifyUser(String(person._id), { type: "emergency.alert", title: `${name} needs attention`, body: message, data: { emergencyId: String(event._id), ownerId: owner.id }, pushBody: "A trusted contact created a safety alert. Open the app.", templateKey: "emergency-event", templateVariables: { name, category: input.category } });
      smsAllowed = await notificationChannelEnabled(String(person._id), "emergency.alert", "sms");
    } else if (contact.externalPhoneEncrypted) {
      try { phone = decryptSecret(contact.externalPhoneEncrypted); } catch { continue; }
    }
    if (phone && smsAllowed) {
      const destinationHash = createHash("sha256").update(phone).digest("hex");
      const key = `emergency:${event.id}:${contact._id}:sms`;
      const outbox = await NotificationOutbox.findOneAndUpdate(
        { idempotencyKey: key },
        { $setOnInsert: { idempotencyKey: key, channel: "sms", recipientHash: destinationHash, recipientEncrypted: encryptSecret(phone), messageEncrypted: encryptSecret(smsBody), templateKey: "emergency-event", state: "queued" } },
        { upsert: true, new: true },
      );
      await EmergencyRecipient.findOneAndUpdate(
        { emergencyId: event._id, recipientId, channel: "sms", destinationHash },
        { $setOnInsert: { emergencyId: event._id, recipientType, recipientId, channel: "sms", destinationHash, state: "queued", outboxId: outbox._id } },
        { upsert: true, new: true },
      );
      queued++;
    }
    if (shareUrl && emailDeliveryConfigured() && contact.emailConsent === true && contact.contactEmailEncrypted) {
      try {
        const email = decryptSecret(contact.contactEmailEncrypted);
        const emailHash = createHash("sha256").update(email).digest("hex");
        const emailKey = `emergency:${event.id}:${contact._id}:email`;
        const emailMessage = `HumanSafety safety alert: ${name} created ${reason}. This alert does not confirm that emergency services have been dispatched.\n\nView the emergency details and latest shared location (link expires in 24 hours): ${shareUrl}\n\nContact the person directly if appropriate.`;
        const emailOutbox = await NotificationOutbox.findOneAndUpdate(
          { idempotencyKey: emailKey },
          { $setOnInsert: { idempotencyKey: emailKey, channel: "email", recipientHash: emailHash, recipientEncrypted: encryptSecret(email), messageEncrypted: encryptSecret(emailMessage), templateKey: "emergency-event", state: "queued" } },
          { upsert: true, new: true },
        );
        await EmergencyRecipient.findOneAndUpdate(
          { emergencyId: event._id, trustedContactId: contact._id, channel: "email", destinationHash: emailHash },
          { $setOnInsert: { emergencyId: event._id, recipientType, recipientId, trustedContactId: contact._id, channel: "email", destinationHash: emailHash, state: "queued", outboxId: emailOutbox._id } },
          { upsert: true },
        );
        emailQueued++;
      } catch (error) {
        console.error("Trusted contact email could not be queued", error instanceof Error ? error.name : "unknown");
      }
    }
    if (isVoiceAlertEligible({
      senderEnabled: Boolean(prefs?.voiceAlertsEnabled),
      senderConsent: voiceOwnerConsent,
      providerConfigured: voiceConfigured,
      recipientConsent: contact.voiceConsent === true,
      registeredRecipient: Boolean(contact.contactUserId && person?.phone),
    })) {
      const destinationHash = createHash("sha256").update(person.phone).digest("hex");
      const key = `emergency:${event.id}:${contact._id}:voice`;
      const outbox = await NotificationOutbox.findOneAndUpdate(
        { idempotencyKey: key },
        { $setOnInsert: { idempotencyKey: key, channel: "voice", recipientHash: destinationHash, recipientEncrypted: encryptSecret(person.phone), messageEncrypted: encryptSecret("automated emergency voice alert"), templateKey: "emergency-event", state: "queued" } },
        { upsert: true, new: true },
      );
      await EmergencyRecipient.findOneAndUpdate(
        { emergencyId: event._id, recipientId, channel: "voice", trustedContactId: contact._id },
        { $setOnInsert: { emergencyId: event._id, recipientType, recipientId, trustedContactId: contact._id, channel: "voice", destinationHash, state: "queued", outboxId: outbox._id } },
        { upsert: true, new: true },
      );
      voiceQueued++;
    }
  }

  let familyAlertCount = 0;
  if (await hasConsent(owner.id, "family-emergency-alerts")) {
    const familyIds = await FamilyMember.distinct("familyId", { userId: owner.id, state: "active" });
    const optedInMembers = familyIds.length ? await FamilyMember.find({
      familyId: { $in: familyIds },
      userId: { $ne: owner.id },
      state: "active",
      "familyAlertPreferences.sos": true,
    }).select("userId").limit(100).lean() as { userId: unknown }[] : [];
    const familyUserIds = [...new Set(optedInMembers.map((member) => String(member.userId)))]
      .filter((userId) => !registeredById.has(userId));
    const familyUsers = familyUserIds.length
      ? await User.find({ _id: { $in: familyUserIds }, status: "active" }).select("_id").lean() as { _id: unknown }[]
      : [];
    for (const person of familyUsers) {
      await EmergencyRecipient.findOneAndUpdate(
        { emergencyId: event._id, recipientType: "user", recipientId: person._id, channel: "in-app" },
        { $setOnInsert: { emergencyId: event._id, recipientType: "user", recipientId: person._id, channel: "in-app", state: "sent" } },
        { upsert: true },
      );
      await notifyUser(String(person._id), {
        type: "emergency.alert",
        title: `${name} needs attention`,
        body: `${name} created a safety alert. This alert does not confirm that emergency services have been dispatched. Please contact the person directly if appropriate.`,
        data: { emergencyId: String(event._id), ownerId: owner.id },
        pushBody: "A family member created a safety alert. Open the app.",
        templateKey: "emergency-event",
        templateVariables: { name, category: input.category },
      });
      familyAlertCount++;
    }
  }

  let organizations: OrgDispatchResult = { requested: 0, organizations: [], skipped: "auto-share-off" };
  try {
    organizations = await dispatchSosToAllowedOrganizations({
      emergencyId: String(event._id), ownerId: owner.id, ownerVip: Boolean(owner.vipActive), category: input.category, note: input.note,
      location: snapshot ? { lat: snapshot.lat, lng: snapshot.lng, accuracy: snapshot.accuracy, capturedAt: snapshot.capturedAt } : undefined,
    });
  } catch (error) {
    // Contacts were already alerted; a failure here must never fail the SOS itself.
    console.error("Organization dispatch failed", error instanceof Error ? error.name : "unknown");
  }
  await recordEmergencyDispatch(String(event._id), organizations);
  flushSoon();
  const contactCount = queued + emailQueued + contacts.filter((c) => c.contactUserId).length + familyAlertCount;
  const voiceCallStatus = !prefs?.voiceAlertsEnabled
    ? "off"
    : !voiceConfigured
      ? "provider-unavailable"
      : !voiceOwnerConsent
        ? "off"
      : voiceQueued
        ? "queued"
        : "no-eligible-contacts";
  return { id: event.id, state: event.state, recipientCount: queued + emailQueued + familyAlertCount, emailQueued, deliveryStatus: contactCount ? "queued-not-yet-delivered" : "no-consenting-trusted-contacts", voiceCallStatus, organizations };
}

export async function cancelEmergency(owner: { id: string; displayName?: string }, emergencyId: string, reason: string) {
  const alerted = await EmergencyRecipient.find({ emergencyId, state: { $in: ["sent", "provider-delivered", "acknowledged"] } }).select("recipientType recipientId outboxId").lean() as any[];
  const emergency = await Emergency.findOneAndUpdate(
    { _id: emergencyId, ownerId: owner.id, state: { $nin: ["cancelled", "closed"] } },
    { $set: { state: "cancelled", cancellationReason: reason, publicShareRevokedAt: new Date() } },
    { new: true },
  );
  if (!emergency) return null;
  await cancelPendingVoiceCallsForEmergency(String(emergency._id));
  await EmergencyRecipient.updateMany({ emergencyId, state: { $in: ["queued", "sending", "sent", "provider-delivered"] } }, { $set: { state: "cancelled" } });

  await closeLinkedOrganizationRequests(emergencyId, owner.id, "cancelled");
  const name = owner.displayName ?? "A trusted contact";
  const text = `HumanSafety update: ${name} cancelled their safety alert. No action is needed.`;
  const smsText = await renderNotificationTemplate("emergency-cancelled", "sms", { name }, { subject: "", body: text });
  const told = new Set<string>();
  for (const recipient of alerted) {
    if (recipient.recipientType === "user" && recipient.recipientId) {
      if (told.has(String(recipient.recipientId))) continue;
      told.add(String(recipient.recipientId));
      await notifyUser(String(recipient.recipientId), { type: "emergency.cancelled", title: "Safety alert cancelled", body: text, data: { emergencyId }, pushBody: "A safety alert was cancelled." });
    } else if (recipient.outboxId) {
      const original = await NotificationOutbox.findById(recipient.outboxId).select("+recipientEncrypted").lean() as any;
      if (!original?.recipientEncrypted) continue;
      const key = `emergency-cancel:${emergencyId}:${recipient._id}:sms`;
      await NotificationOutbox.updateOne(
        { idempotencyKey: key },
        { $setOnInsert: { idempotencyKey: key, channel: "sms", recipientHash: original.recipientHash, recipientEncrypted: original.recipientEncrypted, messageEncrypted: encryptSecret(smsText.body), templateKey: "emergency-cancelled", state: "queued" } },
        { upsert: true },
      );
    }
  }
  flushSoon();
  return { id: String(emergency._id), state: "cancelled", notifiedCount: alerted.length };
}

export async function resolveEmergency(owner: { id: string; displayName?: string }, emergencyId: string) {
  const emergency = await Emergency.findOneAndUpdate(
    { _id: emergencyId, ownerId: owner.id, state: { $in: ["created", "active"] } },
    { $set: { state: "closed", resolvedAt: new Date(), publicShareRevokedAt: new Date() } },
    { new: true },
  );
  if (!emergency) return null;
  await cancelPendingVoiceCallsForEmergency(String(emergency._id));

  const alerted = await EmergencyRecipient.find({
    emergencyId,
    state: { $in: ["sent", "provider-delivered", "acknowledged"] },
  }).select("recipientType recipientId").lean() as any[];
  await EmergencyRecipient.updateMany(
    { emergencyId, state: { $in: ["queued", "sending"] } },
    { $set: { state: "cancelled" } },
  );

  await closeLinkedOrganizationRequests(emergencyId, owner.id, "resolved");
  const name = owner.displayName ?? "A trusted contact";
  const message = `HumanSafety update: ${name} marked their safety alert as resolved. No action is needed.`;
  const notifiedUsers = new Set<string>();
  for (const recipient of alerted) {
    if (recipient.recipientType !== "user" || !recipient.recipientId) continue;
    const userId = String(recipient.recipientId);
    if (notifiedUsers.has(userId)) continue;
    notifiedUsers.add(userId);
    await notifyUser(userId, {
      type: "emergency.resolved",
      title: "Safety alert resolved",
      body: message,
      data: { emergencyId },
      pushBody: "A trusted contact marked their safety alert as resolved.",
    });
  }
  flushSoon();
  return { id: String(emergency._id), state: "closed", resolvedAt: emergency.resolvedAt, notifiedCount: alerted.length };
}
