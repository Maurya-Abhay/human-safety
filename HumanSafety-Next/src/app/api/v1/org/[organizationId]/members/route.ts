import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { OrganizationMember, User } from "@/server/db/models";
import { orgContext } from "@/server/mobile/org";
import { route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route<{ organizationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await orgContext(request, (await params).organizationId, { roles: ["admin"] });
  const members = await OrganizationMember.find({ organizationId: ctx.org._id, status: { $ne: "removed" } }).limit(200).lean() as any[];
  const users = await User.find({ _id: { $in: members.map((m) => m.userId) } }).select("displayName").lean() as any[];
  const names = new Map(users.map((u) => [String(u._id), u.displayName]));
  return success({ items: members.map((m) => ({ id: String(m._id), name: names.get(String(m.userId)) ?? "Unknown", role: m.role, status: m.status, availability: m.availability, lastLocationAt: m.lastLocation?.capturedAt?.toISOString?.() ?? null })) }, ctx.requestId);
});
