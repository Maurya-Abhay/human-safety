import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { OrganizationMember } from "@/server/db/models";
import { orgContext } from "@/server/mobile/org";
import { parseBody, route } from "@/server/mobile/http";

/** Going offline also clears the stored location so a stale position is never shown. */
export const PUT = route<{ organizationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await orgContext(request, (await params).organizationId);
  const { availability } = await parseBody(request, z.object({ availability: z.enum(["available", "busy", "offline"]) }));
  await OrganizationMember.updateOne({ _id: ctx.member._id }, { $set: { availability }, ...(availability === "offline" ? { $unset: { lastLocation: "" } } : {}) });
  return success({ availability }, ctx.requestId);
});
