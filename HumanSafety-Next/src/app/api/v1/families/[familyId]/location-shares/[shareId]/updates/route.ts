import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { FamilyLocationShare, FamilyMember, FamilySafePlace } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { coordinateSchema } from "@/server/mobile/schemas";
import { approximateFamilyCoordinates, isFamilyLocationTimestampValid } from "@/server/mobile/family-location-geometry";
import { evaluateGeofence, geofenceRecipients } from "@/server/mobile/geofence";
import { notifyUser } from "@/server/notifications/notify";

type Params = { familyId: string; shareId: string };

export const POST = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-location-update", limit: 60 } });
  const point = await parseBody(request, coordinateSchema);
  const { familyId: rawFamilyId, shareId: rawShareId } = await params;
  const familyId = objectId(rawFamilyId, "Family");
  const shareId = objectId(rawShareId, "Location share");
  const share = await FamilyLocationShare.findOne({ _id: shareId, familyId, ownerId: ctx.userId });
  if (!share) throw new HttpError(404, "NOT_FOUND", "Family location share not found.");
  if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family location share not found.");
  }
  if (share.state !== "active" || share.expiresAt <= new Date()) {
    throw new HttpError(409, "LOCATION_SHARE_INACTIVE", "This family location share is not active.");
  }
  if (!(await hasConsent(ctx.userId, "family-location-sharing"))) {
    await FamilyLocationShare.updateOne({ _id: share._id }, {
      $set: { state: "stopped", revokedAt: new Date() },
      $unset: { latestPoint: "" },
    });
    throw new HttpError(403, "CONSENT_REQUIRED", "Family location-sharing consent has been withdrawn.");
  }
  const capturedAt = point.capturedAt ? new Date(point.capturedAt) : new Date();
  if (!isFamilyLocationTimestampValid(capturedAt)) {
    throw new HttpError(422, "LOCATION_TIMESTAMP_INVALID", "The location timestamp must be current.");
  }
  const previousTimestamp = share.latestPoint?.capturedAt?.getTime();
  if (previousTimestamp && Date.now() - previousTimestamp < 1000) {
    throw new HttpError(429, "LOCATION_UPDATE_TOO_FREQUENT", "Wait at least one second between location updates.");
  }
  const coordinates = share.precision === "approximate"
    ? approximateFamilyCoordinates(point.lat, point.lng)
    : { lat: point.lat, lng: point.lng };
  const result = await FamilyLocationShare.updateOne({ _id: share._id, state: "active", expiresAt: { $gt: new Date() } }, {
    $set: {
      latestPoint: {
        ...coordinates,
        ...(share.precision === "precise" && point.accuracy !== undefined ? { accuracy: point.accuracy } : {}),
        capturedAt,
      },
    },
  });
  if (result.matchedCount !== 1) throw new HttpError(409, "LOCATION_SHARE_INACTIVE", "This family location share is no longer active.");
  // Safe-place arrival/leave alerts. Best effort: a geofence problem must never fail a location update.
  try {
    const places = await FamilySafePlace.find({ familyId, ownerId: ctx.userId, state: "active" }).lean() as { _id: unknown; name: string; lat: number; lng: number; radiusMeters: number; insideState?: boolean; recipientIds: unknown[] }[];
    for (const place of places) {
      const result = evaluateGeofence(place, point);
      if (result.ignored || result.inside === (place.insideState ?? null)) continue;
      // Compare-and-set so two simultaneous updates cannot send the same alert twice.
      const claimed = await FamilySafePlace.updateOne(
        { _id: place._id, insideState: place.insideState === undefined ? { $exists: false } : place.insideState },
        { $set: { insideState: result.inside, ...(result.transition ? { lastTransitionAt: new Date() } : {}) } },
      );
      if (!result.transition || claimed.modifiedCount !== 1) continue;
      const recipients = geofenceRecipients(place.recipientIds.map(String), (share.recipientIds ?? []).map(String), String(ctx.userId));
      const verb = result.transition === "arrived" ? "arrived at" : "left";
      await Promise.all(recipients.map((recipientId) => notifyUser(recipientId, {
        type: result.transition === "arrived" ? "family.safe_place.arrived" : "family.safe_place.left",
        title: result.transition === "arrived" ? "Arrived at a safe place" : "Left a safe place",
        body: `${ctx.user.displayName} ${verb} ${place.name}.`,
        data: { familyId: String(familyId), safePlaceId: String(place._id), transition: String(result.transition) },
        pushBody: `${ctx.user.displayName} ${verb} ${place.name}.`,
      })));
    }
  } catch { /* geofence alerts are best effort */ }
  return success({ updated: true, capturedAt: capturedAt.toISOString() }, ctx.requestId);
});
