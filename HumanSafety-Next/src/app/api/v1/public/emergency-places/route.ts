import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { route } from "@/server/mobile/http";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";
import { ATTRIBUTION, EXTERNAL_DISCLAIMER, MAX_RADIUS_M, MIN_RADIUS_M, PLACE_CATEGORIES, findNearbyPlaces, OverpassUnavailableError } from "@/server/osm/overpass";

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(MIN_RADIUS_M / 1000).max(MAX_RADIUS_M / 1000).default(5),
  types: z.string().trim().max(120).optional(),
});

/** Public, no-login nearby hospitals, clinics, police, ambulance, fire stations and petrol pumps from OpenStreetMap (Overpass). External data, never HumanSafety-verified. */
export const GET = route(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const limited = await enforceRateLimit(rateLimitKey("public-emergency-places", ip), 20);
  if (!limited.success) throw new HttpError(429, limited.unavailable ? "RATE_LIMIT_UNAVAILABLE" : "RATE_LIMITED", "Nearby search is temporarily unavailable. Try again shortly.");
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) throw new HttpError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid query.");
  const requested = parsed.data.types ? parsed.data.types.split(",").map((value) => value.trim()).filter(Boolean) : [];
  const unknown = requested.filter((value) => !(PLACE_CATEGORIES as readonly string[]).includes(value));
  if (unknown.length) throw new HttpError(422, "VALIDATION_ERROR", `Unknown place type. Use: ${PLACE_CATEGORIES.join(", ")}.`);
  try {
    const result = await findNearbyPlaces(parsed.data.lat, parsed.data.lng, parsed.data.radiusKm * 1000, requested);
    const response = success({
      items: result.items,
      dataStatus: result.status,
      fetchedAt: result.fetchedAt,
      truncated: result.truncated,
      source: "OpenStreetMap",
      attribution: ATTRIBUTION,
      verified: false,
      disclaimer: EXTERNAL_DISCLAIMER,
    });
    // Shared CDN cache protects the public Overpass servers; stale results are not cached downstream.
    response.headers.set("Cache-Control", result.status === "stale" ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600");
    return response;
  } catch (error) {
    if (error instanceof OverpassUnavailableError) throw new HttpError(503, "PLACES_SOURCE_UNAVAILABLE", "OpenStreetMap data is temporarily unavailable. Please try again, or use the verified HumanSafety directory.");
    throw error;
  }
});
