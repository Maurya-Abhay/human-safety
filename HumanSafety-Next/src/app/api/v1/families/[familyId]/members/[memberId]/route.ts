import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { revokeFamilyLocationAccess } from "@/server/mobile/family-location";

type Params = { familyId: string; memberId: string };

export const DELETE = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { familyId, memberId } = await params;
  const fid = objectId(familyId, "Family");
  const actor = await FamilyMember.findOne({ familyId: fid, userId: ctx.userId, state: "active", role: { $in: ["owner", "admin"] } }).lean() as { role: string } | null;
  if (!actor) throw new HttpError(403, "FORBIDDEN", "Only the family owner or an administrator can remove members.");
  const target = await FamilyMember.findOne({ _id: objectId(memberId, "Member"), familyId: fid, state: "active" }).lean() as { _id: unknown; userId: unknown; role: string } | null;
  if (!target) throw new HttpError(404, "NOT_FOUND", "Active family member not found.");
  const family = await Family.findById(fid).select("ownerId").lean() as { ownerId: unknown } | null;
  if (String(target.userId) === String(family?.ownerId)) throw new HttpError(409, "OWNER_CANNOT_BE_REMOVED", "The family owner cannot be removed.");
  if (actor.role !== "owner" && target.role === "admin") throw new HttpError(403, "FORBIDDEN", "Only the owner can remove another administrator.");
  await FamilyMember.updateOne({ _id: target._id, state: "active" }, { $set: { state: "removed" } });
  await revokeFamilyLocationAccess(String(fid), String(target.userId));
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.member.removed", resourceType: "family_member", resourceId: String(target._id), requestId: ctx.requestId });
  return success({ removed: true, memberId }, ctx.requestId);
});

/** Owner changes a member's role. The owner role moves only through ownership transfer. */
export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { familyId, memberId } = await params;
  const { role } = await parseBody(request, z.object({ role: z.enum(["admin", "member"]) }));
  const fid = objectId(familyId, "Family");
  if (!(await Family.exists({ _id: fid, ownerId: ctx.userId, status: "active" }))) throw new HttpError(403, "FORBIDDEN", "Only the family owner can change roles.");
  const target = await FamilyMember.findOneAndUpdate({ _id: objectId(memberId, "Member"), familyId: fid, state: "active", role: { $ne: "owner" } }, { $set: { role } }, { new: true });
  if (!target) throw new HttpError(404, "NOT_FOUND", "Active non-owner member not found.");
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.member.role_changed", resourceType: "family_member", resourceId: String(target._id), requestId: ctx.requestId, metadata: { role } });
  return success({ id: String(target._id), role: target.role }, ctx.requestId);
});
