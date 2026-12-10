import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Organization } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { distanceKm, orgPublicDto, DISCLAIMER } from "@/server/mobile/org";
import { route } from "@/server/mobile/http";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.5).max(100).default(25),
  type: z.enum(["hospital", "ambulance", "police", "support-point", "other"]).optional(),
});

export const GET = route(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const limited = await enforceRateLimit(rateLimitKey("public-emergency-directory", ip), 60);
  if (!limited.success) throw new HttpError(429, limited.unavailable ? "RATE_LIMIT_UNAVAILABLE" : "RATE_LIMITED", "The directory is temporarily unavailable. Try again shortly.");
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) throw new HttpError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid query.");
  if ((parsed.data.lat === undefined) !== (parsed.data.lng === undefined)) {
    throw new HttpError(422, "LOCATION_REQUIRED", "Provide both latitude and longitude, or neither.");
  }
  await connectDb();
  const filter = { status: "verified", ...(parsed.data.type ? { orgType: parsed.data.type } : {}) };
  const organizations = parsed.data.lat !== undefined && parsed.data.lng !== undefined
    ? await Organization.find({
        ...filter,
        geo: {
          $nearSphere: {
            $geometry: { type: "Point", coordinates: [parsed.data.lng, parsed.data.lat] },
            $maxDistance: parsed.data.radiusKm * 1000,
          },
        },
      }).limit(50).lean() as { _id: unknown; geo?: { coordinates: [number, number] } }[]
    : await Organization.find(filter).sort({ name: 1 }).limit(100).lean() as { _id: unknown; geo?: { coordinates: [number, number] } }[];
  const items = organizations.map((organization) => {
    const coordinates = organization.geo?.coordinates;
    const location = coordinates?.length === 2 && coordinates.every(Number.isFinite)
      ? { lat: coordinates[1], lng: coordinates[0] }
      : null;
    const distance = parsed.data.lat !== undefined && parsed.data.lng !== undefined && location
      ? distanceKm(parsed.data.lat, parsed.data.lng, location.lat, location.lng)
      : undefined;
    return {
      ...orgPublicDto(organization, distance),
      location,
    };
  });
  const response = success({
    items,
    disclaimer: `${DISCLAIMER} Listings are admin-verified directory entries, not a live dispatch or availability guarantee.`,
    source: "HumanSafety admin-verified organization records",
  });
  response.headers.set("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  return response;
});
