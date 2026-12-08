import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { requirePassword } from "@/server/mobile/reauth";

const schema = z.object({ memberId: z.string(), password: z.string().min(1).max(128) });

/** Owner hands the family to another active member. Needs the owner's password; the previous owner becomes an administrator. */
export const POST = route<{ familyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const familyId = objectId((await params).familyId, "Family");
  const body = await parseBody(request, schema);
  await requirePassword(ctx.userId, body.password);
  const family = await Family.findOne({ _id: familyId, ownerId: ctx.userId, status: "active" }).select("_id").lean();
  if (!family) throw new HttpError(403, "FORBIDDEN", "Only the family owner can transfer ownership.");
  const target = await FamilyMember.findOne({ _id: objectId(body.memberId, "Member"), familyId, state: "active" }).lean() as { _id: unknown; userId: unknown } | null;
  if (!target || String(target.userId) === ctx.userId) throw new HttpError(422, "INVALID_TARGET", "Choose another active member.");
  const moved = await Family.updateOne({ _id: familyId, ownerId: ctx.userId }, { $set: { ownerId: target.userId } });
  if (!moved.modifiedCount) throw new HttpError(409, "CONFLICT", "Ownership changed while processing.");
  await FamilyMember.updateOne({ _id: target._id }, { $set: { role: "owner" } });
  await FamilyMember.updateOne({ familyId, userId: ctx.userId, state: "active" }, { $set: { role: "admin" } });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.ownership.transferred", resourceType: "family", resourceId: String(familyId), requestId: ctx.requestId });
  return success({ transferred: true }, ctx.requestId);
});
