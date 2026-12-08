import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Emergency, EmergencyDetail, CaseUpdate, Organization, OrganizationMember, OrganizationRequest } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { OPEN_STATES, SCOPES } from "@/server/mobile/cases";
import { userContext } from "@/server/mobile/context";
import { DISCLAIMER } from "@/server/mobile/org";
import { isoOrNull, objectId, paginate, parseBody, requireIdempotencyKey, route } from "@/server/mobile/http";
import { coordinateSchema } from "@/server/mobile/schemas";
import { notifyUser } from "@/server/notifications/notify";

const schema = z.object({
  organizationId: z.string(),
  dataScope: z.array(z.enum(SCOPES)).max(SCOPES.length).default([]),
  note: z.string().trim().max(2000).optional(),
  emergencyId: z.string().optional(),
  location: coordinateSchema.optional(),
});

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const orgs = new Map<string, string>();
  const page = await paginate(OrganizationRequest, { requesterId: ctx.userId }, request, "organizationId state dataScope createdAt closedAt", (r: any) => ({
    id: String(r._id), organizationId: String(r.organizationId), state: r.state, dataScope: r.dataScope, createdAt: isoOrNull(r.createdAt), closedAt: isoOrNull(r.closedAt),
  }));
  const found = await Organization.find({ _id: { $in: page.items.map((i) => i.organizationId) } }).select("name").lean() as any[];
  for (const o of found) orgs.set(String(o._id), o.name);
  return success({ ...page, items: page.items.map((i) => ({ ...i, organizationName: orgs.get(i.organizationId) ?? null })) }, ctx.requestId);
});

/**
 * Asks a verified organization for help. This creates a request for the organization's team to review; it is not
 * emergency-service dispatch and nothing is shared beyond the scopes the person chose.
 */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "org-request", limit: 10 } });
  const key = requireIdempotencyKey(request);
  const body = await parseBody(request, schema);
  const organizationId = objectId(body.organizationId, "Organization");

  const existing = await OrganizationRequest.findOne({ requesterId: ctx.userId, idempotencyKey: key }).lean() as any;
  if (existing) {
    if (String(existing.organizationId) !== organizationId) throw new HttpError(409, "IDEMPOTENCY_CONFLICT", "This Idempotency-Key was already used for a different request.");
    return success({ id: String(existing._id), state: existing.state, repeated: true, disclaimer: DISCLAIMER }, ctx.requestId);
  }

  const org = await Organization.findOne({ _id: organizationId, status: "verified" }).select("name availability").lean() as any;
  if (!org) throw new HttpError(404, "NOT_FOUND", "Verified organization not found.");
  if (org.availability?.state === "unavailable") throw new HttpError(409, "ORGANIZATION_UNAVAILABLE", "This organization reports that it is not available right now.");
  if ((await OrganizationRequest.countDocuments({ requesterId: ctx.userId, state: { $in: OPEN_STATES } })) >= 3) throw new HttpError(409, "TOO_MANY_OPEN_REQUESTS", "You already have 3 open requests. Cancel one or wait for a response.");

  if (body.dataScope.includes("location") && !body.location) throw new HttpError(422, "LOCATION_REQUIRED", "Include your location or remove 'location' from dataScope.");
  if (body.dataScope.includes("location") && !(await hasConsent(ctx.userId, "location-sharing"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to location-sharing before sharing your location.");
  if (body.dataScope.includes("medical-details")) {
    const detail = await EmergencyDetail.findOne({ userId: ctx.userId }).select("shareWithOrganizations").lean() as any;
    if (!detail?.shareWithOrganizations || !(await hasConsent(ctx.userId, "medical-details-sharing"))) throw new HttpError(403, "CONSENT_REQUIRED", "Save emergency details with sharing enabled, and record medical-details-sharing consent first.");
  }
  if (body.emergencyId) {
    if (!(await Emergency.exists({ _id: objectId(body.emergencyId, "Emergency"), ownerId: ctx.userId, state: { $in: ["created", "active"] } }))) throw new HttpError(404, "NOT_FOUND", "Active emergency not found.");
  }

  let created;
  try {
    created = await OrganizationRequest.create({
      requesterId: ctx.userId, organizationId, dataScope: body.dataScope, note: body.note, emergencyId: body.emergencyId ?? null, state: "submitted", idempotencyKey: key,
      ...(body.location && body.dataScope.includes("location") ? { locationSnapshot: { lat: body.location.lat, lng: body.location.lng, accuracy: body.location.accuracy, capturedAt: body.location.capturedAt ? new Date(body.location.capturedAt) : new Date() } } : {}),
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "IDEMPOTENCY_CONFLICT", "A duplicate request was already submitted.");
    throw error;
  }
  await CaseUpdate.create({ caseId: created._id, organizationId, actorType: "requester", actorId: ctx.userId, kind: "created", toState: "submitted", visibleToRequester: true });

  const members = await OrganizationMember.find({ organizationId, status: "active" }).select("userId").limit(50).lean() as any[];
  await Promise.all(members.map((m) => notifyUser(String(m.userId), { type: "case.new", title: "New request waiting", body: "A new HumanSafety request is waiting for your team. This is not an emergency-service dispatch.", data: { organizationId, requestId: String(created._id) }, pushBody: "A new request is waiting." })));
  return success({ id: String(created._id), state: "submitted", disclaimer: DISCLAIMER }, ctx.requestId);
});
