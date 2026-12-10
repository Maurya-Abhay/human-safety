import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyJourney, FamilyJourneyAccessLog, FamilyMember, User } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { coordinateSchema } from "@/server/mobile/schemas";
import { approximateFamilyCoordinates, isFamilyLocationTimestampValid } from "@/server/mobile/family-location-geometry";
import { notifyUser } from "@/server/notifications/notify";

type Params = { familyId: string };
const createSchema = z.object({
  destination: z.string().trim().min(2).max(160),
  recipientIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(20),
  consentVersion: z.string().trim().min(1).max(40),
  precision: z.enum(["approximate", "precise"]).default("approximate"),
  etaAt: z.string().datetime(),
  expiresInMinutes: z.number().int().min(5).max(24 * 60).default(240),
  initialPoint: coordinateSchema,
});

export const GET = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-journeys-read", limit: 60 } });
  const familyId = objectId((await params).familyId, "Family");
  if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const now = new Date();
  const journeys = await FamilyJourney.find({
    familyId,
    $or: [{ ownerId: ctx.userId }, { recipientIds: ctx.userId }],
    expiresAt: { $gt: new Date(now.getTime() - 30 * 24 * 60 * 60_000) },
  }).sort({ createdAt: -1 }).limit(50).lean() as {
    _id: unknown; ownerId: unknown; destination: string; etaAt: Date; precision: string; state: string;
    expiresAt: Date; createdAt: Date; latestPoint?: { lat?: number; lng?: number; accuracy?: number; capturedAt?: Date };
  }[];
  const activeOwners = await FamilyMember.distinct("userId", {
    familyId,
    userId: { $in: journeys.map((journey) => journey.ownerId) },
    state: "active",
  });
  const activeOwnerIds = new Set(activeOwners.map(String));
  const visible = journeys.filter((journey) => activeOwnerIds.has(String(journey.ownerId)));
  const users = await User.find({ _id: { $in: visible.map((journey) => journey.ownerId) } })
    .select("displayName")
    .lean() as { _id: unknown; displayName: string }[];
  const names = new Map(users.map((user) => [String(user._id), user.displayName]));
  const received = visible.filter((journey) => String(journey.ownerId) !== ctx.userId);
  if (received.length) {
    await FamilyJourneyAccessLog.insertMany(received.map((journey) => ({
      familyId,
      journeyId: journey._id,
      ownerId: journey.ownerId,
      viewerId: ctx.userId,
      accessedAt: now,
    })));
  }
  return success({ items: visible.map((journey) => {
    const point = journey.latestPoint?.capturedAt && Number.isFinite(journey.latestPoint.lat) && Number.isFinite(journey.latestPoint.lng)
      ? {
          lat: journey.latestPoint.lat as number,
          lng: journey.latestPoint.lng as number,
          accuracy: journey.precision === "precise" ? journey.latestPoint.accuracy ?? null : null,
          capturedAt: journey.latestPoint.capturedAt.toISOString(),
        }
      : null;
    return {
      id: String(journey._id),
      ownerId: String(journey.ownerId),
      ownerName: names.get(String(journey.ownerId)) ?? "Family member",
      isOwner: String(journey.ownerId) === ctx.userId,
      destination: journey.destination,
      etaAt: journey.etaAt.toISOString(),
      precision: journey.precision,
      state: journey.state === "active" && journey.expiresAt <= now ? "expired" : journey.state,
      latest: point,
      stale: !!point && now.getTime() - new Date(point.capturedAt).getTime() > 5 * 60_000,
      expiresAt: journey.expiresAt.toISOString(),
      createdAt: journey.createdAt.toISOString(),
    };
  }) }, ctx.requestId);
});

export const POST = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-journey-create", limit: 10 } });
  const body = await parseBody(request, createSchema);
  const familyId = objectId((await params).familyId, "Family");
  if (!(await Family.exists({ _id: familyId, status: "active" })) ||
      !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const recipientIds = [...new Set(body.recipientIds)];
  if (recipientIds.includes(ctx.userId)) throw new HttpError(422, "INVALID_RECIPIENTS", "You cannot share a journey with yourself.");
  const activeRecipients = await FamilyMember.countDocuments({ familyId, userId: { $in: recipientIds }, state: "active" });
  if (activeRecipients !== recipientIds.length) throw new HttpError(422, "INVALID_RECIPIENTS", "Every recipient must be an active member of this family.");
  if (!(await hasConsent(ctx.userId, "family-location-sharing"))) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before sharing a journey.");
  }
  if ((await FamilyJourney.countDocuments({ familyId, ownerId: ctx.userId, state: "active", expiresAt: { $gt: new Date() } })) >= 10) {
    throw new HttpError(409, "TOO_MANY_JOURNEYS", "Complete or cancel an existing journey before starting another.");
  }
  const expiresAt = new Date(Date.now() + body.expiresInMinutes * 60_000);
  const etaAt = new Date(body.etaAt);
  if (etaAt <= new Date() || etaAt > expiresAt) throw new HttpError(422, "INVALID_ETA", "The ETA must be in the future and before the journey expires.");
  const capturedAt = body.initialPoint.capturedAt ? new Date(body.initialPoint.capturedAt) : new Date();
  if (!isFamilyLocationTimestampValid(capturedAt)) throw new HttpError(422, "LOCATION_TIMESTAMP_INVALID", "The location timestamp must be current.");
  const coordinates = body.precision === "approximate"
    ? approximateFamilyCoordinates(body.initialPoint.lat, body.initialPoint.lng)
    : { lat: body.initialPoint.lat, lng: body.initialPoint.lng };
  const journey = await FamilyJourney.create({
    familyId,
    ownerId: ctx.userId,
    recipientIds,
    consentVersion: body.consentVersion,
    destination: body.destination,
    etaAt,
    precision: body.precision,
    state: "active",
    expiresAt,
    latestPoint: {
      ...coordinates,
      ...(body.precision === "precise" && body.initialPoint.accuracy !== undefined ? { accuracy: body.initialPoint.accuracy } : {}),
      capturedAt,
    },
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "family.journey.started",
    resourceType: "family_journey",
    resourceId: String(journey._id),
    requestId: ctx.requestId,
    metadata: { familyId: String(familyId), recipientCount: recipientIds.length, precision: body.precision },
  });
  const recipients = await User.find({ _id: { $in: recipientIds }, status: "active" }).select("_id").lean() as { _id: unknown }[];
  await Promise.all(recipients.map((recipient) => notifyUser(String(recipient._id), {
    type: "family.journey.started",
    title: "Family journey shared",
    body: `${ctx.user.displayName} shared a time-limited journey with you.`,
    data: { familyId: String(familyId), journeyId: String(journey._id) },
    pushBody: "A family member shared a journey with you.",
  })));
  return success({ id: String(journey._id), state: journey.state, expiresAt: journey.expiresAt.toISOString() }, ctx.requestId);
});
