import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { revokeFamilyLocationAccess } from "@/server/mobile/family-location";

export const POST = route<{ familyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { reason } = await parseBody(request, z.object({ reason: z.string().trim().max(500).optional() }));
  const id = objectId((await params).familyId, "Family");
  const family = await Family.findById(id).select("ownerId").lean() as { ownerId: unknown } | null;
  if (!family) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  if (String(family.ownerId) === ctx.userId) throw new HttpError(409, "OWNER_TRANSFER_REQUIRED", "The owner must transfer ownership before leaving.");
  const membership = await FamilyMember.findOneAndUpdate({ familyId: id, userId: ctx.userId, state: "active" }, { $set: { state: "left" } });
  if (!membership) throw new HttpError(404, "NOT_FOUND", "Active family membership not found.");
  await revokeFamilyLocationAccess(String(id), ctx.userId);
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.member.left", resourceType: "family", resourceId: String(id), reason: reason ?? "Member left", requestId: ctx.requestId });
  return success({ id: String(id), left: true }, ctx.requestId);
});
