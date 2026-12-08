import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { DeviceEvent } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { createEmergency } from "@/server/mobile/emergency";
import { objectId, parseBody, route } from "@/server/mobile/http";

import { EVENT_CATEGORY as CATEGORY, EVENT_SOURCE } from "@/server/mobile/device-events";
const schema = z.object({ note: z.string().trim().max(2000).optional() });

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The person says "yes, I need help". Only then is an emergency created from the event. */
export const POST = route<{ eventId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { note } = await parseBody(request, schema);
  const id = objectId((await params).eventId, "Event");
  const claimed = await DeviceEvent.findOneAndUpdate({ _id: id, userId: ctx.userId, state: "received" }, { $set: { state: "confirmed", resolvedAt: new Date() } }, { new: true }).lean() as any;
  if (!claimed) throw new HttpError(409, "INVALID_STATE", "This event is no longer waiting for confirmation.");
  try {
    const category = CATEGORY[claimed.type as keyof typeof CATEGORY] ?? "other";
    const emergency = await createEmergency({ id: ctx.userId, displayName: ctx.user.displayName, vipActive: ctx.user.vipActive }, { category, triggerSource: EVENT_SOURCE[claimed.type as keyof typeof EVENT_SOURCE], note, locationSnapshot: claimed.locationSnapshot?.lat !== undefined ? { lat: claimed.locationSnapshot.lat, lng: claimed.locationSnapshot.lng, accuracy: claimed.locationSnapshot.accuracy } : undefined }, `device-event:${id}`);
    await DeviceEvent.updateOne({ _id: id }, { $set: { emergencyId: emergency.id } });
    return success({ id: String(id), state: "confirmed", emergency }, ctx.requestId);
  } catch (error) {
    await DeviceEvent.updateOne({ _id: id, state: "confirmed" }, { $set: { state: "received" }, $unset: { resolvedAt: "" } });
    throw error;
  }
});
