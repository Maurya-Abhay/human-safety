import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Organization } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { distanceKm, orgPublicDto, DISCLAIMER } from "@/server/mobile/org";
import { route } from "@/server/mobile/http";

const query = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(0.5).max(100).default(15),
  type: z.enum(["hospital", "ambulance", "police", "support-point", "other"]).optional(),
});

/** Verified organizations near a point. Listing never implies that an organization will respond. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "org-nearby", limit: 60 } });
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) throw new HttpError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid query.");
  const { lat, lng, radiusKm, type } = parsed.data;
  const orgs = await Organization.find({
    status: "verified", ...(type ? { orgType: type } : {}),
    geo: { $nearSphere: { $geometry: { type: "Point", coordinates: [lng, lat] }, $maxDistance: radiusKm * 1000 } },
  }).limit(25).lean() as { geo: { coordinates: [number, number] } }[];
  return success({
    items: orgs.map((org) => orgPublicDto(org, distanceKm(lat, lng, org.geo.coordinates[1], org.geo.coordinates[0]))),
    disclaimer: DISCLAIMER,
  }, ctx.requestId);
});
