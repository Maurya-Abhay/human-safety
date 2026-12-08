import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { Organization, OrganizationMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Organizations this person operates for. The client uses this to decide which operational mode to show. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const members = await OrganizationMember.find({ userId: ctx.userId, status: "active" }).limit(20).lean() as any[];
  const orgs = await Organization.find({ _id: { $in: members.map((m) => m.organizationId) } }).select("name orgType status").lean() as any[];
  const byId = new Map(orgs.map((o) => [String(o._id), o]));
  return success({
    items: members.flatMap((m) => {
      const org = byId.get(String(m.organizationId));
      return org ? [{ organizationId: String(org._id), name: org.name, orgType: org.orgType, role: m.role, verified: org.status === "verified", availability: m.availability }] : [];
    }),
  }, ctx.requestId);
});
