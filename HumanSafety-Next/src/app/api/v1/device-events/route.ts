import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, DeviceEvent } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { hasConsent } from "@/server/mobile/consent";
import { createEmergency } from "@/server/mobile/emergency";
import { isoOrNull, paginate, parseBody, requireIdempotencyKey, route } from "@/server/mobile/http";
import { coordinateSchema } from "@/server/mobile/schemas";

const schema = z.object({
  type: z.enum(["crash-suspected", "fall-suspected", "sos-hardware-trigger"]),
  occurredAt: z.string().datetime(),
  confidence: z.number().min(0).max(1).optional(),
  // Minimal, allowlisted summary values only. Raw sensor streams and audio are never accepted.
  summary: z.object({ peakG: z.number().min(0).max(200), speedKmh: z.number().min(0).max(400), durationMs: z.number().int().min(0).max(600000), impactCount: z.number().int().min(0).max(100) }).partial().strict().default({}),
  locationSnapshot: coordinateSchema.optional(),
  confirmationRequired: z.boolean().optional(),
  /** Confirmed hardware gestures and crash/fall only. Requires `auto-sos` consent. */
  autoConfirmAfterSeconds: z.number().int().min(10).max(60).optional(),
});

/* eslint-disable @typescript-eslint/no-explicit-any */
const dto = (e: any) => ({ id: String(e._id), type: e.type, state: e.state, occurredAt: isoOrNull(e.occurredAt), emergencyId: e.emergencyId ? String(e.emergencyId) : null, createdAt: isoOrNull(e.createdAt) });

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await paginate(DeviceEvent, { userId: ctx.userId }, request, "type state occurredAt emergencyId createdAt", dto), ctx.requestId);
});

/**
 * Receives a device-derived event summary from a signed-in device. Suspected crashes and falls, and staged hardware SOS
 * gestures, are only recorded until confirmed. Legacy explicit hardware events still create an emergency immediately.
 */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "device-event", limit: 20 } });
  const key = requireIdempotencyKey(request);
  const body = await parseBody(request, schema);
  if (!ctx.deviceId) throw new HttpError(409, "NO_CURRENT_DEVICE", "Sign in from the app so this session is linked to a device.");

  const existing = await DeviceEvent.findOne({ userId: ctx.userId, idempotencyKey: key }).lean();
  if (existing) return success({ ...dto(existing), repeated: true }, ctx.requestId);

  if (body.confirmationRequired && body.type !== "sos-hardware-trigger") {
    throw new HttpError(422, "INVALID_CONFIRMATION_MODE", "Only a hardware SOS gesture can request staged confirmation.");
  }
  const stagedHardware = body.type === "sos-hardware-trigger" && body.confirmationRequired === true;
  if (!(await hasConsent(ctx.userId, "device-events")) && !stagedHardware) {
    throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to device-events before the app sends device event summaries.");
  }
  const occurredAt = new Date(body.occurredAt);
  if (occurredAt.getTime() > Date.now() + 2 * 60_000 || occurredAt.getTime() < Date.now() - 24 * 3600_000) throw new HttpError(422, "INVALID_TIMESTAMP", "occurredAt must be within the last 24 hours and not in the future.");
  if ((await DeviceEvent.countDocuments({ userId: ctx.userId, deviceId: ctx.deviceId, createdAt: { $gt: new Date(Date.now() - 24 * 3600_000) } })) >= 50) throw new HttpError(429, "RATE_LIMITED", "This device has sent too many events today.");

  if (body.autoConfirmAfterSeconds !== undefined) {
    if (body.type === "sos-hardware-trigger" && !stagedHardware) {
      throw new HttpError(422, "AUTO_CONFIRM_NOT_APPLICABLE", "A hardware SOS countdown must request staged confirmation.");
    }
    if (!(await hasConsent(ctx.userId, "auto-sos"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to auto-sos before arming an automatic alert.");
  }
  const autoConfirmAt = body.autoConfirmAfterSeconds !== undefined ? new Date(Date.now() + body.autoConfirmAfterSeconds * 1000) : null;
  let event;
  try {
    event = await DeviceEvent.create({ userId: ctx.userId, deviceId: ctx.deviceId, idempotencyKey: key, type: body.type, occurredAt, confidence: body.confidence, autoConfirmAt, summary: body.summary, locationSnapshot: body.locationSnapshot ? { ...body.locationSnapshot, capturedAt: body.locationSnapshot.capturedAt ? new Date(body.locationSnapshot.capturedAt) : new Date() } : undefined });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "IDEMPOTENCY_CONFLICT", "A duplicate event was already recorded.");
    throw error;
  }
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "device_event.received", resourceType: "device-event", resourceId: String(event._id), requestId: ctx.requestId, metadata: { type: body.type } });

  if (body.type === "sos-hardware-trigger" && !stagedHardware) {
    const emergency = await createEmergency({ id: ctx.userId, displayName: ctx.user.displayName, vipActive: ctx.user.vipActive }, { category: "personal-safety", triggerSource: "hardware", locationSnapshot: body.locationSnapshot }, `device-event:${event._id}`);
    await DeviceEvent.updateOne({ _id: event._id }, { $set: { state: "confirmed", emergencyId: emergency.id, resolvedAt: new Date() } });
    return success({ id: String(event._id), state: "confirmed", emergency, action: "emergency-created" }, ctx.requestId);
  }
  return success({ ...dto(event), action: "ask-user-to-confirm", autoConfirmAt: autoConfirmAt?.toISOString() ?? null }, ctx.requestId);
});
