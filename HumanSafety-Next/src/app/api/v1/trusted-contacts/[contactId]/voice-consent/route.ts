import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, TrustedContact } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { cancelPendingVoiceCallsForContact } from "@/server/mobile/voice-alerts";

export const PATCH = route<{ contactId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, z.object({ voiceConsent: z.boolean() }));
  const contactId = objectId((await params).contactId, "Trusted contact");
  const contact = await TrustedContact.findOneAndUpdate(
    { _id: contactId, contactUserId: ctx.userId, state: "active", consent: true },
    { $set: { voiceConsent: body.voiceConsent } },
    { new: true },
  ).select("_id voiceConsent");
  if (!contact) throw new HttpError(404, "NOT_FOUND", "Active trusted-contact relationship not found.");
  if (!body.voiceConsent) await cancelPendingVoiceCallsForContact(String(contact._id));
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: body.voiceConsent ? "trusted_contact.voice_consent_granted" : "trusted_contact.voice_consent_withdrawn",
    resourceType: "trusted_contact",
    resourceId: String(contact._id),
    requestId: ctx.requestId,
  });
  return success({ id: String(contact._id), voiceConsent: Boolean(contact.voiceConsent) }, ctx.requestId);
});
