import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, FamilyInvitation } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

export const POST = route<{ invitationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const hash = createHash("sha256").update(ctx.user.phone).digest("hex");
  const invitation = await FamilyInvitation.findOneAndUpdate({ _id: objectId((await params).invitationId, "Invitation"), inviteePhoneHash: hash, state: "pending", expiresAt: { $gt: new Date() } }, { $set: { state: "declined", inviteeId: ctx.userId, respondedAt: new Date() } });
  if (!invitation) throw new HttpError(404, "INVITATION_NOT_FOUND", "A valid family invitation was not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.invitation.declined", resourceType: "family_invitation", resourceId: String(invitation._id), requestId: ctx.requestId });
  return success({ invitationId: String(invitation._id), declined: true }, ctx.requestId);
});
