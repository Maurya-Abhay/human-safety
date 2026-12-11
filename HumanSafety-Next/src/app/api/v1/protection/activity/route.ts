import type { NextRequest } from "next/server";
import { z } from "zod";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { ProtectionActivity } from "@/server/db/models";
import { parseBody, route } from "@/server/mobile/http";
import { userContext } from "@/server/mobile/context";

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100000).optional(),
  capturedAt: z.string().datetime().optional(),
});

const updateSchema = z.object({
  mode: z.enum(["unknown", "stationary", "walking", "riding"]),
  speedKmh: z.number().min(0).max(400).nullable().optional(),
  location: locationSchema.optional(),
});

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "protection-activity-read", limit: 60 } });
  await connectDb();
  const activity = await ProtectionActivity.findOne({ userId: ctx.userId, expiresAt: { $gt: new Date() } })
    .sort({ updatedAt: -1 })
    .lean();
  const response = success({
    activity: activity ? {
      mode: activity.mode,
      speedKmh: activity.speedKmh,
      location: activity.location?.lat != null && activity.location.lng != null
        ? { lat: activity.location.lat, lng: activity.location.lng, accuracy: activity.location.accuracy ?? null, capturedAt: activity.location.capturedAt?.toISOString() ?? null }
        : null,
      updatedAt: activity.updatedAt.toISOString(),
      expiresAt: activity.expiresAt.toISOString(),
    } : null,
  }, ctx.requestId);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});

export const PUT = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "protection-activity", limit: 30 } });
  if (!ctx.deviceId) throw new HttpError(409, "DEVICE_SESSION_REQUIRED", "Activity updates require a signed-in app device.");
  const body = await parseBody(request, updateSchema);
  await connectDb();
  await ProtectionActivity.findOneAndUpdate(
    { userId: ctx.userId, deviceId: ctx.deviceId },
    {
      $set: {
        mode: body.mode,
        speedKmh: body.speedKmh ?? null,
        expiresAt: new Date(Date.now() + 90_000),
        ...(body.location ? {
          location: {
            lat: body.location.lat,
            lng: body.location.lng,
            ...(body.location.accuracy !== undefined ? { accuracy: body.location.accuracy } : {}),
            capturedAt: body.location.capturedAt ? new Date(body.location.capturedAt) : new Date(),
          },
        } : {}),
      },
    },
    { upsert: true, new: true, runValidators: true },
  );
  return success({ synced: true }, ctx.requestId);
});

export const DELETE = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "protection-activity", limit: 30 } });
  if (!ctx.deviceId) throw new HttpError(409, "DEVICE_SESSION_REQUIRED", "Activity can only be cleared from the app device.");
  await connectDb();
  await ProtectionActivity.deleteOne({ userId: ctx.userId, deviceId: ctx.deviceId });
  return success({ cleared: true }, ctx.requestId);
});
