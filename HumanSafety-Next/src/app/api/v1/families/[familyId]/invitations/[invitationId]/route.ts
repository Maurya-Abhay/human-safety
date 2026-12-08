import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, FamilyInvitation, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/** Revokes a pending invitation. */
export const DELETE = route<{ familyId: string; invitationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { familyId, invitationId } = await params;
  const fid = objectId(familyId, "Family");
  if (!(await FamilyMember.exists({ familyId: fid, userId: ctx.userId, state: "active", role: { $in: ["owner", "admin"] } }))) throw new HttpError(403, "FORBIDDEN", "Only the family owner or an administrator can revoke invitations.");
  const item = await FamilyInvitation.findOneAndUpdate({ _id: objectId(invitationId, "Invitation"), familyId: fid, state: "pending" }, { $set: { state: "revoked", respondedAt: new Date() } });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Pending invitation not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.invitation.revoked", resourceType: "family_invitation", resourceId: String(item._id), requestId: ctx.requestId });
  return success({ revoked: true }, ctx.requestId);
});
