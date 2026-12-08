import { fingerprint } from "@/server/security/fingerprint";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { failure, success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { DirectoryReport, Organization } from "@/server/db/models";
import { objectId, route } from "@/server/mobile/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const base = {
  reason: z.enum(["incorrect-contact", "incorrect-address", "closed-or-unavailable", "incorrect-services", "other"]),
  description: z.string().trim().max(1500).optional(),
  consent: z.literal(true),
};
// Existing contract (organizationId) is unchanged; an OpenStreetMap listing can be reported with `external`.
const schema = z.union([
  z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i), ...base }),
  z.object({
    external: z.object({
      id: z.string().regex(/^osm:(node|way|relation)\/\d{1,15}$/),
      name: z.string().trim().max(120).optional(),
      category: z.enum(["hospital", "clinic", "police", "ambulance", "fire-station", "fuel"]),
      lat: z.number().min(-90).max(90).optional(),
      lng: z.number().min(-180).max(180).optional(),
    }),
    ...base,
  }),
]);

export const POST = route(async (request: NextRequest) => {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const limited = await enforceRateLimit(rateLimitKey("directory-report", ip), 5, 3600);
  if (!limited.success) return failure(limited.unavailable ? "RATE_LIMIT_UNAVAILABLE" : "RATE_LIMITED", "Too many directory reports. Try again later.", 429);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The report could not be processed.", 422, parsed.error.issues);
  await connectDb();
  if ("external" in parsed.data) {
    const { external } = parsed.data;
    const report = await DirectoryReport.create({
      source: "openstreetmap",
      externalId: external.id,
      externalName: external.name,
      externalCategory: external.category,
      ...(external.lat !== undefined && external.lng !== undefined ? { externalLocation: { lat: external.lat, lng: external.lng } } : {}),
      reason: parsed.data.reason,
      description: parsed.data.description,
      ipHash: fingerprint(ip),
    });
    return success({ id: String(report._id), status: report.status });
  }
  const organizationId = objectId(parsed.data.organizationId, "Organization");
  const organization = await Organization.findOne({ _id: organizationId, status: "verified" }).select("_id").lean();
  if (!organization) return failure("NOT_FOUND", "Verified directory listing not found.", 404);
  const report = await DirectoryReport.create({
    organizationId,
    reason: parsed.data.reason,
    description: parsed.data.description,
    ipHash: fingerprint(ip),
  });
  return success({ id: String(report._id), status: report.status });
});
