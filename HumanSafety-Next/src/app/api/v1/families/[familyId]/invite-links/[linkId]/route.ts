import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, FamilyInviteLink, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/** Revoke an unused invitation link so its code or QR code stops working. */
export const DELETE = route<{ familyId: string; linkId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { familyId: rawFamily, linkId: rawLink } = await params;
  const familyId = objectId(rawFamily, "Family");
  if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active", role: { $in: ["owner", "admin"] } }))) throw new HttpError(403, "FORBIDDEN", "Only the family owner or an administrator can manage invitation links.");
  const result = await FamilyInviteLink.updateOne({ _id: objectId(rawLink, "Invitation link"), familyId, state: "active" }, { $set: { state: "revoked" } });
  if (!result.modifiedCount) throw new HttpError(404, "NOT_FOUND", "Active invitation link not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.invite-link.revoked", resourceType: "family_invite_link", resourceId: rawLink, requestId: ctx.requestId });
  return success({ revoked: true }, ctx.requestId);
});
