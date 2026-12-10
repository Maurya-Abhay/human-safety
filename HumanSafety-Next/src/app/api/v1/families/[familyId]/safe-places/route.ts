import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyMember, FamilySafePlace, FamilySafePlaceAccessLog, User } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { approximateFamilyCoordinates } from "@/server/mobile/family-location-geometry";
import { notifyUser } from "@/server/notifications/notify";

type Params = { familyId: string };
const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(["home", "work", "school", "other"]),
  recipientIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(20),
  precision: z.enum(["approximate", "precise"]).default("approximate"),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(50).max(5000).default(200),
  consentVersion: z.string().trim().min(1).max(40),
});

export const GET = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-safe-places-read", limit: 60 } });
  const familyId = objectId((await params).familyId, "Family");
  if (!(await Family.exists({ _id: familyId, status: "active" })) ||
      !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const places = await FamilySafePlace.find({
    familyId,
    state: "active",
    $or: [{ ownerId: ctx.userId }, { recipientIds: ctx.userId }],
  }).sort({ updatedAt: -1 }).limit(100).lean() as {
    _id: unknown; ownerId: unknown; recipientIds: unknown[]; name: string; category: string;
    precision: string; lat: number; lng: number; radiusMeters: number; updatedAt: Date;
  }[];
  const owners = await FamilyMember.distinct("userId", {
    familyId,
    userId: { $in: places.map((place) => place.ownerId) },
    state: "active",
  });
  const activeOwners = new Set(owners.map(String));
  const visiblePlaces = places.filter((place) => activeOwners.has(String(place.ownerId)));
  const users = await User.find({ _id: { $in: visiblePlaces.map((place) => place.ownerId) } })
    .select("displayName")
    .lean() as { _id: unknown; displayName: string }[];
  const names = new Map(users.map((user) => [String(user._id), user.displayName]));
  if (visiblePlaces.length) {
    await FamilySafePlaceAccessLog.insertMany(visiblePlaces.map((place) => ({
      familyId,
      safePlaceId: place._id,
      ownerId: place.ownerId,
      viewerId: ctx.userId,
      accessedAt: new Date(),
    })));
  }
  return success({ items: visiblePlaces.map((place) => ({
    id: String(place._id),
    ownerId: String(place.ownerId),
    ownerName: names.get(String(place.ownerId)) ?? "Family member",
    name: place.name,
    category: place.category,
    precision: place.precision,
    lat: place.lat,
    lng: place.lng,
    radiusMeters: place.radiusMeters,
    updatedAt: place.updatedAt.toISOString(),
  })) }, ctx.requestId);
});

export const POST = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-safe-place-create", limit: 10 } });
  const body = await parseBody(request, createSchema);
  const familyId = objectId((await params).familyId, "Family");
  if (!(await Family.exists({ _id: familyId, status: "active" })) ||
      !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  if (!(await hasConsent(ctx.userId, "family-location-sharing"))) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before sharing a safe place.");
  }
  if ((await FamilySafePlace.countDocuments({ familyId, ownerId: ctx.userId, state: "active" })) >= 50) {
    throw new HttpError(409, "TOO_MANY_SAFE_PLACES", "Remove an existing safe place before creating another.");
  }
  const recipientIds = [...new Set(body.recipientIds)];
  if (recipientIds.includes(ctx.userId)) throw new HttpError(422, "INVALID_RECIPIENTS", "You cannot share a safe place with yourself.");
  const activeRecipientCount = await FamilyMember.countDocuments({
    familyId,
    userId: { $in: recipientIds },
    state: "active",
  });
  if (activeRecipientCount !== recipientIds.length) {
    throw new HttpError(422, "INVALID_RECIPIENTS", "Every recipient must be an active member of this family.");
  }
  const coordinates = body.precision === "approximate"
    ? approximateFamilyCoordinates(body.lat, body.lng)
    : { lat: body.lat, lng: body.lng };
  const place = await FamilySafePlace.create({
    familyId,
    ownerId: ctx.userId,
    recipientIds,
    name: body.name,
    consentVersion: body.consentVersion,
    category: body.category,
    precision: body.precision,
    ...coordinates,
    radiusMeters: body.radiusMeters,
    state: "active",
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "family.safe_place.created",
    resourceType: "family_safe_place",
    resourceId: String(place._id),
    requestId: ctx.requestId,
    metadata: { familyId: String(familyId), recipientCount: recipientIds.length, precision: body.precision },
  });
  const recipients = await User.find({ _id: { $in: recipientIds }, status: "active" }).select("_id").lean() as { _id: unknown }[];
  await Promise.all(recipients.map((recipient) => notifyUser(String(recipient._id), {
    type: "family.safe_place.shared",
    title: "Family safe place shared",
    body: `${ctx.user.displayName} shared a safe place with you.`,
    data: { familyId: String(familyId), safePlaceId: String(place._id) },
    pushBody: "A family member shared a safe place with you.",
  })));
  return success({ id: String(place._id), category: place.category, precision: place.precision }, ctx.requestId);
});
