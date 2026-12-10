import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { FamilyJourney, FamilyMember } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { coordinateSchema } from "@/server/mobile/schemas";
import { approximateFamilyCoordinates, isFamilyLocationTimestampValid } from "@/server/mobile/family-location-geometry";

type Params = { familyId: string; journeyId: string };

export const POST = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-journey-update", limit: 60 } });
  const point = await parseBody(request, coordinateSchema);
  const { familyId: rawFamilyId, journeyId: rawJourneyId } = await params;
  const familyId = objectId(rawFamilyId, "Family");
  const journeyId = objectId(rawJourneyId, "Journey");
  const journey = await FamilyJourney.findOne({ _id: journeyId, familyId, ownerId: ctx.userId });
  if (!journey || !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Journey not found.");
  }
  if (journey.state !== "active" || journey.expiresAt <= new Date()) throw new HttpError(409, "JOURNEY_INACTIVE", "This journey is not active.");
  if (!(await hasConsent(ctx.userId, "family-location-sharing"))) {
    await FamilyJourney.updateOne({ _id: journey._id }, { $set: { state: "cancelled", completedAt: new Date() }, $unset: { latestPoint: "" } });
    throw new HttpError(403, "CONSENT_REQUIRED", "Family location-sharing consent has been withdrawn.");
  }
  const capturedAt = point.capturedAt ? new Date(point.capturedAt) : new Date();
  if (!isFamilyLocationTimestampValid(capturedAt)) throw new HttpError(422, "LOCATION_TIMESTAMP_INVALID", "The location timestamp must be current.");
  const previousTimestamp = journey.latestPoint?.capturedAt?.getTime();
  if (previousTimestamp && Date.now() - previousTimestamp < 1000) throw new HttpError(429, "LOCATION_UPDATE_TOO_FREQUENT", "Wait at least one second between location updates.");
  const coordinates = journey.precision === "approximate"
    ? approximateFamilyCoordinates(point.lat, point.lng)
    : { lat: point.lat, lng: point.lng };
  const result = await FamilyJourney.updateOne(
    { _id: journey._id, state: "active", expiresAt: { $gt: new Date() } },
    { $set: { latestPoint: { ...coordinates, ...(journey.precision === "precise" && point.accuracy !== undefined ? { accuracy: point.accuracy } : {}), capturedAt } } },
  );
  if (result.matchedCount !== 1) throw new HttpError(409, "JOURNEY_INACTIVE", "This journey is no longer active.");
  return success({ updated: true, capturedAt: capturedAt.toISOString() }, ctx.requestId);
});
