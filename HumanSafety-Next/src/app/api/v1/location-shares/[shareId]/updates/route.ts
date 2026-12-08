import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { LocationPoint, LocationShare } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { coordinateSchema } from "@/server/mobile/schemas";

/** The owner's app posts positions while a share is active. One point per second at most; old points expire after 30 days. */
export const POST = route<{ shareId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "location-update", limit: 60 } });
  const point = await parseBody(request, coordinateSchema);
  const share = await LocationShare.findOne({ _id: objectId((await params).shareId, "Location share"), ownerId: ctx.userId });
  if (!share) throw new HttpError(404, "NOT_FOUND", "Location share not found.");
  if (share.state !== "active" || share.expiresAt <= new Date()) throw new HttpError(409, "LOCATION_SHARE_INACTIVE", "This location share is not active.");
  const capturedAt = point.capturedAt ? new Date(point.capturedAt) : new Date();
  if (capturedAt.getTime() > Date.now() + 5 * 60_000 || capturedAt.getTime() < Date.now() - 60 * 60_000) throw new HttpError(422, "LOCATION_TIMESTAMP_INVALID", "The location timestamp is invalid.");
  await LocationPoint.create({ shareId: share._id, ownerId: ctx.userId, lat: point.lat, lng: point.lng, accuracy: point.accuracy, capturedAt });
  return success({ updated: true, capturedAt: capturedAt.toISOString() }, ctx.requestId);
});
