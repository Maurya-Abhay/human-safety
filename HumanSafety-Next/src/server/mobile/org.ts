import "server-only";
import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/errors";
import { Organization, OrganizationMember } from "@/server/db/models";
import { userContext, type UserContext } from "@/server/mobile/context";
import { objectId } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type OrgType = "hospital" | "ambulance" | "police" | "support-point" | "other";
export type OrgContext = UserContext & { member: any; org: any };

export const DISCLAIMER = "HumanSafety requests are not emergency-service dispatch. An organization is not guaranteed to respond. If someone is in danger, contact local emergency services.";

export function orgTypeFromCategory(category: string): OrgType {
  switch (category) {
    case "hospital-clinic": return "hospital";
    case "ambulance": return "ambulance";
    case "police-help-desk": return "police";
    case "petrol-support": return "support-point";
    default: return "other";
  }
}

/**
 * Authenticates a future Hospital / Ambulance / Police mobile client.
 * The caller must be an active member of a currently verified organization; unknown and foreign
 * organizations both answer 404 so membership cannot be probed.
 */
export async function orgContext(request: NextRequest, organizationId: string, options: { roles?: ("admin" | "operator")[]; types?: OrgType[]; rate?: { key: string; limit: number } } = {}): Promise<OrgContext> {
  const ctx = await userContext(request, options.rate ? { rate: options.rate } : {});
  const id = objectId(organizationId, "Organization");
  const member = await OrganizationMember.findOne({ organizationId: id, userId: ctx.userId, status: "active" });
  if (!member) throw new HttpError(404, "NOT_FOUND", "Organization not found.");
  const org = await Organization.findOne({ _id: id });
  if (!org || org.status !== "verified") throw new HttpError(403, "ORGANIZATION_NOT_ACTIVE", "This organization is not currently verified.");
  if (options.roles && !options.roles.includes(member.role)) throw new HttpError(403, "FORBIDDEN", "Your organization role does not allow this action.");
  if (options.types && !options.types.includes(org.orgType)) throw new HttpError(403, "NOT_AVAILABLE_FOR_ORGANIZATION_TYPE", "This operation is not available for your organization type.");
  return { ...ctx, member, org };
}

const rad = (value: number) => (value * Math.PI) / 180;
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function orgPublicDto(org: any, distance?: number) {
  return {
    id: String(org._id), name: org.name, orgType: org.orgType, category: org.category, address: org.address ?? null,
    phone: org.phone ?? null, services: org.services ?? [], operatingHours: org.operatingHours ?? null,
    availability: { state: org.availability?.state ?? "unknown", note: org.availability?.note ?? null, updatedAt: org.availability?.updatedAt?.toISOString?.() ?? null },
    ...(distance === undefined ? {} : { distanceKm: Math.round(distance * 10) / 10 }),
    disclaimer: DISCLAIMER,
  };
}
