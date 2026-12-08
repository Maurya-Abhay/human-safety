import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Emergency } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { updateLinkedOrganizationLocation } from "@/server/mobile/org-dispatch";
import { coordinateSchema } from "@/server/mobile/schemas";

/**
 * While an SOS is active the app posts the newest position here (about every 15 seconds). Registered contacts read it from
 * `GET /emergencies/incoming/{id}`; organizations that were granted the `location` scope see it on their open case. Nothing
 * is kept as a track: only the latest position is stored.
 */
export const POST = route<{ emergencyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "emergency-update", limit: 30 } });
  const id = objectId((await params).emergencyId, "Emergency");
  const { location } = await parseBody(request, z.object({ location: coordinateSchema }));
  const now = new Date();
  const updated = await Emergency.findOneAndUpdate(
    { _id: id, ownerId: ctx.userId, state: { $in: ["created", "active"] } },
    { $set: { locationSnapshot: { lat: location.lat, lng: location.lng, accuracy: location.accuracy, capturedAt: location.capturedAt ? new Date(location.capturedAt) : now }, lastLocationAt: now } },
    { new: true },
  ).select("_id").lean();
  if (!updated) throw new HttpError(409, "EMERGENCY_NOT_ACTIVE", "This emergency is no longer active.");
  await updateLinkedOrganizationLocation(String(id), ctx.userId, location);
  return success({ recorded: true, at: now.toISOString() }, ctx.requestId);
});
