import "server-only";
import { AuditLog, CaseUpdate, Emergency, EmergencyDetail, Organization, OrganizationMember, OrganizationRequest, SosPreference, User } from "@/server/db/models";
import { entitlementsFor } from "@/server/entitlements";
import { hasConsent } from "@/server/mobile/consent";
import { distanceKm } from "@/server/mobile/org";
import { notifyUser } from "@/server/notifications/notify";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const DEFAULT_AUTO_SCOPES = ["identity", "contact", "location"] as const;
const CANCELLABLE = ["submitted", "queued", "delivered", "acknowledged", "accepted"];

export type OrgDispatchInput = {
  emergencyId: string;
  ownerId: string;
  ownerVip: boolean;
  category: string;
  note?: string;
  location?: { lat: number; lng: number; accuracy?: number; capturedAt?: Date };
};
export type OrgDispatchResult = { requested: number; organizations: { id: string; name: string; orgType: string; distanceKm: number }[]; skipped?: "auto-share-off" | "consent-missing" | "no-location" | "none-allowed" | "none-in-range" };

/**
 * Pure selection rule, kept separate so it can be tested: of the organizations the person allowed, keep verified ones that
 * report they are not unavailable and are inside both the person's radius and the organization's own service radius, take the
 * nearest one of each type (so one SOS does not flood five hospitals), then the nearest overall up to the plan limit.
 */
export function pickNearestAllowed(
  point: { lat: number; lng: number },
  orgs: { id: string; name: string; orgType: string; lat: number; lng: number; serviceRadiusKm?: number | null; availability?: string }[],
  radiusKm: number,
  maxOrganizations: number,
) {
  const candidates = orgs
    .filter((o) => o.availability !== "unavailable")
    .map((o) => ({ ...o, distance: distanceKm(point.lat, point.lng, o.lat, o.lng) }))
    .filter((o) => o.distance <= radiusKm && (!o.serviceRadiusKm || o.distance <= o.serviceRadiusKm))
    .sort((a, b) => a.distance - b.distance);
  const bestPerType = new Map<string, (typeof candidates)[number]>();
  for (const candidate of candidates) if (!bestPerType.has(candidate.orgType)) bestPerType.set(candidate.orgType, candidate);
  return [...bestPerType.values()].sort((a, b) => a.distance - b.distance).slice(0, Math.max(0, maxOrganizations));
}

/**
 * Sends an SOS to the organizations the person pre-approved. Nothing here picks an organization the person did not choose:
 * the allow-list lives in the person's SOS settings, needs the `organization-auto-share` consent, and each entry carries the
 * data scope the person chose for it. This creates a request for the team to review; it is not emergency-service dispatch.
 */
export async function dispatchSosToAllowedOrganizations(input: OrgDispatchInput): Promise<OrgDispatchResult> {
  const prefs = await SosPreference.findOne({ userId: input.ownerId }).lean() as any;
  if (!prefs?.autoShareEnabled) return { requested: 0, organizations: [], skipped: "auto-share-off" };
  if (!(await hasConsent(input.ownerId, "organization-auto-share"))) return { requested: 0, organizations: [], skipped: "consent-missing" };
  if (!input.location) return { requested: 0, organizations: [], skipped: "no-location" };
  const allowed: { organizationId: unknown; scopes?: string[] }[] = prefs.organizations ?? [];
  if (!allowed.length) return { requested: 0, organizations: [], skipped: "none-allowed" };

  const docs = await Organization.find({ _id: { $in: allowed.map((a) => a.organizationId) }, status: "verified", "geo.coordinates.0": { $exists: true } }).select("name orgType geo serviceRadiusKm availability").lean() as any[];
  const picked = pickNearestAllowed(
    { lat: input.location.lat, lng: input.location.lng },
    docs.map((o) => ({ id: String(o._id), name: o.name, orgType: o.orgType, lng: o.geo.coordinates[0], lat: o.geo.coordinates[1], serviceRadiusKm: o.serviceRadiusKm, availability: o.availability?.state })),
    prefs.autoShareRadiusKm ?? 25,
    entitlementsFor({ vipActive: input.ownerVip }).maxOrganizationsPerSos,
  );
  if (!picked.length) return { requested: 0, organizations: [], skipped: "none-in-range" };

  // Medical details travel only if the person saved them with sharing on and consented, exactly as for a manual request.
  const detail = await EmergencyDetail.findOne({ userId: input.ownerId }).select("shareWithOrganizations").lean() as any;
  const medicalOk = Boolean(detail?.shareWithOrganizations) && (await hasConsent(input.ownerId, "medical-details-sharing"));
  const owner = await User.findById(input.ownerId).select("displayName").lean() as any;
  const who = owner?.displayName ?? "A HumanSafety user";
  const created: OrgDispatchResult["organizations"] = [];

  for (const org of picked) {
    const entry = allowed.find((a) => String(a.organizationId) === org.id);
    const scopes = (entry?.scopes?.length ? entry.scopes : [...DEFAULT_AUTO_SCOPES]).filter((s) => s !== "medical-details" || medicalOk);
    const key = `emergency:${input.emergencyId}:${org.id}`;
    const note = [`Automatic SOS (${input.category}).`, input.note?.trim()].filter(Boolean).join(" ").slice(0, 2000);
    const request = await OrganizationRequest.findOneAndUpdate(
      { requesterId: input.ownerId, organizationId: org.id, idempotencyKey: key },
      { $setOnInsert: { requesterId: input.ownerId, organizationId: org.id, dataScope: scopes, note, emergencyId: input.emergencyId, source: "sos-auto", state: "submitted", idempotencyKey: key, locationSnapshot: { lat: input.location.lat, lng: input.location.lng, accuracy: input.location.accuracy, capturedAt: input.location.capturedAt ?? new Date() } } },
      { upsert: true, new: true },
    ) as any;
    if (!request) continue;
    await CaseUpdate.updateOne({ caseId: request._id, kind: "created" }, { $setOnInsert: { caseId: request._id, organizationId: org.id, actorType: "requester", actorId: input.ownerId, kind: "created", toState: "submitted", note: "Sent automatically because the person pre-approved this organization for SOS.", visibleToRequester: true } }, { upsert: true });
    const members = await OrganizationMember.find({ organizationId: org.id, status: "active" }).select("userId").limit(50).lean() as any[];
    await Promise.all(members.map((m) => notifyUser(String(m.userId), { type: "case.new", title: "SOS request waiting", body: `${who} pre-approved your organization and triggered an SOS near you. Review it now. This is not an emergency-service dispatch.`, data: { organizationId: org.id, requestId: String(request._id), source: "sos-auto" }, pushBody: "An SOS request is waiting for your team." })));
    created.push({ id: org.id, name: org.name, orgType: org.orgType, distanceKm: Math.round(org.distance * 10) / 10 });
  }
  if (created.length) {
    await notifyUser(input.ownerId, { type: "emergency.org_shared", title: "Your SOS also went to nearby organizations", body: `Sent to ${created.map((c) => c.name).join(", ")}. They may accept, decline or not see it. Call your local emergency number if you are in danger.`, data: { emergencyId: input.emergencyId }, pushBody: "Your SOS was also sent to nearby organizations." });
    await AuditLog.create({ actorId: input.ownerId, actorType: "user", action: "emergency.org_auto_shared", resourceType: "emergency", resourceId: input.emergencyId, metadata: { organizationIds: created.map((c) => c.id) } });
  }
  return { requested: created.length, organizations: created };
}

/** Keeps organization cases in step with the SOS they came from, so a false alarm never leaves a team racing to a cancelled case. */
export async function closeLinkedOrganizationRequests(emergencyId: string, ownerId: string, kind: "cancelled" | "resolved") {
  const linked = await OrganizationRequest.find({ emergencyId, requesterId: ownerId, state: { $in: [...CANCELLABLE, "in-progress"] } }).select("organizationId state").lean() as any[];
  const wording = kind === "cancelled" ? "cancelled the SOS (false alarm or no longer needed)" : "marked the SOS as resolved";
  for (const item of linked) {
    const cancellable = CANCELLABLE.includes(item.state);
    if (cancellable) await OrganizationRequest.updateOne({ _id: item._id, state: item.state }, { $set: { state: "cancelled", closedAt: new Date() } });
    await CaseUpdate.create({ caseId: item._id, organizationId: item.organizationId, actorType: "requester", actorId: ownerId, kind: cancellable ? "status" : "note", fromState: item.state, toState: cancellable ? "cancelled" : undefined, note: `The requester ${wording}.`, visibleToRequester: true });
    const members = await OrganizationMember.find({ organizationId: item.organizationId, status: "active" }).select("userId").limit(50).lean() as any[];
    await Promise.all(members.map((m) => notifyUser(String(m.userId), { type: "case.update", title: "SOS request updated", body: `The requester ${wording}.${cancellable ? "" : " Confirm the situation with them before stopping."}`, data: { organizationId: String(item.organizationId), requestId: String(item._id) }, pushBody: "An SOS request was updated." })));
  }
  return linked.length;
}

/** Pushes the newest location into the open organization cases of one SOS (only for cases that were granted the location scope). */
export async function updateLinkedOrganizationLocation(emergencyId: string, ownerId: string, point: { lat: number; lng: number; accuracy?: number }) {
  await OrganizationRequest.updateMany(
    { emergencyId, requesterId: ownerId, dataScope: "location", state: { $in: ["submitted", "queued", "delivered", "acknowledged", "accepted", "in-progress"] } },
    { $set: { locationSnapshot: { lat: point.lat, lng: point.lng, accuracy: point.accuracy, capturedAt: new Date() } } },
  );
}

export async function recordEmergencyDispatch(emergencyId: string, result: OrgDispatchResult) {
  await Emergency.updateOne({ _id: emergencyId }, { $set: { organizationDispatch: { requested: result.requested, ...(result.skipped ? { skipped: result.skipped } : {}) } } });
}
