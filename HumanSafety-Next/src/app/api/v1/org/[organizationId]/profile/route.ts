import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { AuditLog, Organization } from "@/server/db/models";
import { orgContext, orgPublicDto } from "@/server/mobile/org";
import { parseBody, route } from "@/server/mobile/http";

const schema = z.object({
  phone: z.string().trim().min(5).max(30).optional(),
  services: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  operatingHours: z.string().trim().max(200).optional(),
  serviceRadiusKm: z.number().min(0).max(500).optional(),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
});
type Params = { organizationId: string };

export const GET = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await orgContext(request, (await params).organizationId);
  return success({ ...orgPublicDto(ctx.org), capacity: ctx.org.capacity ?? {}, serviceRadiusKm: ctx.org.serviceRadiusKm ?? null, hasLocation: Boolean(ctx.org.geo?.coordinates?.length), myRole: ctx.member.role }, ctx.requestId);
});

/** Service profile. Only organization admins may edit it; a location change is audited because it affects who can find the organization. */
export const PATCH = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await orgContext(request, (await params).organizationId, { roles: ["admin"] });
  const { location, ...rest } = await parseBody(request, schema);
  const update: Record<string, unknown> = { ...rest };
  if (location) update.geo = { type: "Point", coordinates: [location.lng, location.lat] };
  if (Object.keys(update).length) await Organization.updateOne({ _id: ctx.org._id }, { $set: update });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: location ? "organization.profile.updated_with_location" : "organization.profile.updated", resourceType: "organization", resourceId: String(ctx.org._id), requestId: ctx.requestId, metadata: { fields: Object.keys(rest) } });
  return success({ updated: true }, ctx.requestId);
});
