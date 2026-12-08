import type { NextRequest } from "next/server";
import { z } from "zod";
import { entitlementsFor } from "@/server/entitlements";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Family, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const memberships = await FamilyMember.find({ userId: ctx.userId, state: "active" }).limit(50).lean() as any[];
  const families = await Family.find({ _id: { $in: memberships.map((m) => m.familyId) }, status: "active" }).lean() as any[];
  const roles = new Map(memberships.map((m) => [String(m.familyId), m.role]));
  return success({ items: families.map((f) => ({ id: String(f._id), name: f.name, status: f.status, myRole: roles.get(String(f._id)) ?? "member" })) }, ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "family-create", limit: 10 } });
  const { name } = await parseBody(request, z.object({ name: z.string().trim().min(2).max(100) }));
  if ((await Family.countDocuments({ ownerId: ctx.userId, status: "active" })) >= entitlementsFor(ctx.user).maxOwnedFamilies) throw new HttpError(409, "TOO_MANY_FAMILIES", `Your plan allows you to own ${entitlementsFor(ctx.user).maxOwnedFamilies} families.`);
  const family = await Family.create({ name, ownerId: ctx.userId, status: "active" });
  await FamilyMember.create({ familyId: family._id, userId: ctx.userId, role: "owner", state: "active" });
  return success({ id: String(family._id), name: family.name }, ctx.requestId);
});
