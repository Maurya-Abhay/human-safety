import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { route } from "@/server/mobile/http";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";
import { ATTRIBUTION } from "@/server/osm/overpass";
import { GeocodeUnavailableError, geocode } from "@/server/osm/geocode";

const querySchema = z.object({
  q: z.string().trim().min(3, "Enter at least 3 characters.").max(100),
  countryCodes: z.string().trim().regex(/^[a-z]{2}(,[a-z]{2}){0,4}$/i).optional(),
});

/** Manual location search (OpenStreetMap Nominatim) so people can look up places without sharing their GPS. Submit-only, cached, globally throttled. */
export const GET = route(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const limited = await enforceRateLimit(rateLimitKey("public-geocode", ip), 10);
  if (!limited.success) throw new HttpError(429, limited.unavailable ? "RATE_LIMIT_UNAVAILABLE" : "RATE_LIMITED", "Location search is temporarily unavailable. Try again shortly.");
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) throw new HttpError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid query.");
  try {
    const items = await geocode(parsed.data.q, parsed.data.countryCodes?.toLowerCase());
    const response = success({ items, attribution: ATTRIBUTION });
    response.headers.set("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return response;
  } catch (error) {
    if (error instanceof GeocodeUnavailableError) throw new HttpError(503, "GEOCODE_UNAVAILABLE", "Location search is temporarily unavailable. Try again shortly or use your current location.");
    throw error;
  }
});
