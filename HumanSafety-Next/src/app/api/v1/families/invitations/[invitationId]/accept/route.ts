import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyInvitation, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

export const POST = route<{ invitationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const hash = createHash("sha256").update(ctx.user.phone).digest("hex");
  // Claim first (pending -> accepted) so a double tap or replay cannot create two memberships.
  const invitation = await FamilyInvitation.findOneAndUpdate(
    { _id: objectId((await params).invitationId, "Invitation"), inviteePhoneHash: hash, state: "pending", expiresAt: { $gt: new Date() } },
    { $set: { state: "accepted", inviteeId: ctx.userId, respondedAt: new Date() } },
  );
  if (!invitation) throw new HttpError(404, "INVITATION_NOT_FOUND", "A valid family invitation was not found.");
  const family = await Family.findOne({ _id: invitation.familyId, status: "active" }).select("_id").lean();
  if (!family) {
    await FamilyInvitation.updateOne({ _id: invitation._id }, { $set: { state: "expired" } });
    throw new HttpError(409, "FAMILY_UNAVAILABLE", "This family is no longer active.");
  }
  await FamilyMember.updateOne({ familyId: invitation.familyId, userId: ctx.userId }, { $set: { role: invitation.role, state: "active", joinedAt: new Date() } }, { upsert: true, setDefaultsOnInsert: true });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.invitation.accepted", resourceType: "family_invitation", resourceId: String(invitation._id), requestId: ctx.requestId });
  return success({ familyId: String(invitation.familyId), joined: true, role: invitation.role }, ctx.requestId);
});
