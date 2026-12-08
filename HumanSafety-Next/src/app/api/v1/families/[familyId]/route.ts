import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Family, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

type Params = { familyId: string };

export const GET = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).familyId, "Family");
  const membership = await FamilyMember.findOne({ familyId: id, userId: ctx.userId, state: "active" }).select("role").lean() as { role: string } | null;
  const family = membership ? await Family.findOne({ _id: id, status: "active" }).lean() as { name: string; ownerId: unknown } | null : null;
  if (!membership || !family) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  return success({ id: String(id), name: family.name, myRole: membership.role, isOwner: String(family.ownerId) === ctx.userId }, ctx.requestId);
});

export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).familyId, "Family");
  const { name } = await parseBody(request, z.object({ name: z.string().trim().min(2).max(100) }));
  if (!(await FamilyMember.exists({ familyId: id, userId: ctx.userId, state: "active", role: { $in: ["owner", "admin"] } }))) throw new HttpError(403, "FORBIDDEN", "Only the owner or an administrator can rename the family.");
  const family = await Family.findOneAndUpdate({ _id: id, status: "active" }, { $set: { name } }, { new: true });
  if (!family) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  return success({ id: String(id), name: family.name }, ctx.requestId);
});
