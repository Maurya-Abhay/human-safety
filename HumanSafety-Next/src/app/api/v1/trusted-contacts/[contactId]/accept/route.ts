import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, TrustedContact } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

/** The invited person gives explicit consent to receive this person's safety alerts. */
export const POST = route<{ contactId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, z.object({ consent: z.literal(true, { message: "Explicit consent is required." }), voiceConsent: z.boolean().default(false) }));
  const item = await TrustedContact.findOneAndUpdate({ _id: objectId((await params).contactId, "Invitation"), contactUserId: ctx.userId, state: "invited" }, { $set: { state: "active", consent: true, voiceConsent: body.voiceConsent } }, { new: true });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Pending trusted-contact invitation not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "trusted_contact.accepted", resourceType: "trusted_contact", resourceId: String(item._id), requestId: ctx.requestId, metadata: { voiceConsent: body.voiceConsent } });
  return success({ id: String(item._id), state: "active", consent: true, voiceConsent: body.voiceConsent }, ctx.requestId);
});
