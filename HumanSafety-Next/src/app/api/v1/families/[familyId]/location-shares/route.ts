import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyLocationShare, FamilyMember, User } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { coordinateSchema } from "@/server/mobile/schemas";
import { approximateFamilyCoordinates, isFamilyLocationTimestampValid } from "@/server/mobile/family-location-geometry";
import { notifyUser } from "@/server/notifications/notify";

const createSchema = z.object({
  recipientIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(20),
  consentVersion: z.string().trim().min(1).max(40),
  precision: z.enum(["approximate", "precise"]).default("approximate"),
  expiresInMinutes: z.number().int().min(5).max(24 * 60).default(60),
  initialPoint: coordinateSchema.optional(),
});

export const GET = route<{ familyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const familyId = objectId((await params).familyId, "Family");
  if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const shares = await FamilyLocationShare.find({ familyId, ownerId: ctx.userId })
    .select("recipientIds precision state expiresAt createdAt")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean() as { _id: unknown; recipientIds: unknown[]; precision: string; state: string; expiresAt: Date; createdAt: Date }[];
  const now = new Date();
  return success({ items: shares.map((share) => ({
    id: String(share._id),
    recipientCount: share.recipientIds.length,
    precision: share.precision,
    state: (share.expiresAt <= now && (share.state === "active" || share.state === "paused")) ? "expired" : share.state,
    expiresAt: share.expiresAt.toISOString(),
    createdAt: share.createdAt.toISOString(),
  })) }, ctx.requestId);
});

export const POST = route<{ familyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-location-share-create", limit: 10 } });
  const body = await parseBody(request, createSchema);
  const familyId = objectId((await params).familyId, "Family");
  if (!(await Family.exists({ _id: familyId, status: "active" })) ||
      !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const recipientIds = [...new Set(body.recipientIds)];
  if (recipientIds.includes(ctx.userId)) throw new HttpError(422, "INVALID_RECIPIENTS", "You cannot share your location with yourself.");
  const activeRecipients = await FamilyMember.countDocuments({
    familyId,
    userId: { $in: recipientIds },
    state: "active",
  });
  if (activeRecipients !== recipientIds.length) throw new HttpError(422, "INVALID_RECIPIENTS", "Every recipient must be an active member of this family.");
  if (!(await hasConsent(ctx.userId, "family-location-sharing"))) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before sharing your location.");
  }
  if ((await FamilyLocationShare.countDocuments({
    ownerId: ctx.userId,
    familyId,
    state: { $in: ["active", "paused"] },
    expiresAt: { $gt: new Date() },
  })) >= 10) {
    throw new HttpError(409, "TOO_MANY_FAMILY_SHARES", "Stop an existing family location share before starting another.");
  }

  const capturedAt = body.initialPoint
    ? body.initialPoint.capturedAt ? new Date(body.initialPoint.capturedAt) : new Date()
    : undefined;
  if (capturedAt && !isFamilyLocationTimestampValid(capturedAt)) {
    throw new HttpError(422, "LOCATION_TIMESTAMP_INVALID", "The location timestamp must be current.");
  }
  const coordinates = body.initialPoint
    ? body.precision === "approximate"
      ? approximateFamilyCoordinates(body.initialPoint.lat, body.initialPoint.lng)
      : { lat: body.initialPoint.lat, lng: body.initialPoint.lng }
    : undefined;
  const share = await FamilyLocationShare.create({
    familyId,
    ownerId: ctx.userId,
    recipientIds,
    consentVersion: body.consentVersion,
    precision: body.precision,
    state: "active",
    expiresAt: new Date(Date.now() + body.expiresInMinutes * 60_000),
    ...(coordinates && capturedAt ? {
      latestPoint: {
        ...coordinates,
        ...(body.precision === "precise" && body.initialPoint?.accuracy !== undefined ? { accuracy: body.initialPoint.accuracy } : {}),
        capturedAt,
      },
    } : {}),
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "family.location_share.started",
    resourceType: "family_location_share",
    resourceId: String(share._id),
    requestId: ctx.requestId,
    metadata: { familyId: String(familyId), recipientCount: recipientIds.length, precision: body.precision },
  });
  const recipients = await User.find({ _id: { $in: recipientIds }, status: "active" }).select("_id").lean() as { _id: unknown }[];
  await Promise.all(recipients.map((recipient) => notifyUser(String(recipient._id), {
    type: "family.location_share.started",
    title: "Family location shared",
    body: `${ctx.user.displayName} is sharing a time-limited location with you.`,
    data: { familyId: String(familyId), shareId: String(share._id) },
    pushBody: "A family member shared a location with you.",
  })));
  return success({ id: String(share._id), state: share.state, precision: share.precision, expiresAt: share.expiresAt.toISOString() }, ctx.requestId);
});
