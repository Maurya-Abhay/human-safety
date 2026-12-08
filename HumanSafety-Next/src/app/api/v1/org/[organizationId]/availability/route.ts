import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { Organization } from "@/server/db/models";
import { orgContext } from "@/server/mobile/org";
import { parseBody, route } from "@/server/mobile/http";

const count = z.number().int().min(0).max(100000).optional();
const schema = z.object({
  state: z.enum(["available", "limited", "unavailable"]),
  note: z.string().trim().max(200).optional(),
  capacity: z.object({ beds: count, icuBeds: count, emergencyBays: count, ambulancesAvailable: count, officersOnDuty: count }).strict().optional(),
});

/** Organization-level availability and capacity. This is information for requesters, not a promise to respond. */
export const PUT = route<{ organizationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await orgContext(request, (await params).organizationId);
  const body = await parseBody(request, schema);
  await Organization.updateOne({ _id: ctx.org._id }, { $set: { "availability.state": body.state, "availability.note": body.note, "availability.updatedAt": new Date(), ...(body.capacity ? { capacity: body.capacity } : {}) } });
  return success({ state: body.state }, ctx.requestId);
});
