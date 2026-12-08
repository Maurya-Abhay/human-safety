import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, TrustedContact } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

/** For a contact without the app: the owner confirms they have the person's consent. This is recorded and audited. */
export const POST = route<{ contactId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, z.object({ consent: z.literal(true, { message: "Confirm that this person agreed." }), reason: z.string().trim().min(5).max(300) }));
  const item = await TrustedContact.findOneAndUpdate({ _id: objectId((await params).contactId, "Contact"), ownerId: ctx.userId, contactUserId: null, state: "invited" }, { $set: { state: "active", consent: true } }, { new: true });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Pending external contact was not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "trusted_contact.external_activated", resourceType: "trusted_contact", resourceId: String(item._id), reason: body.reason, requestId: ctx.requestId });
  return success({ id: String(item._id), state: "active", consent: true }, ctx.requestId);
});
