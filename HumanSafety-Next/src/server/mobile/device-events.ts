import "server-only";
import { AuditLog, DeviceEvent, User } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { createEmergency } from "@/server/mobile/emergency";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const EVENT_CATEGORY = { "crash-suspected": "accident", "fall-suspected": "medical", "sos-hardware-trigger": "personal-safety" } as const;
export const EVENT_SOURCE = { "crash-suspected": "crash", "fall-suspected": "fall", "sos-hardware-trigger": "hardware" } as const;

/**
 * Turns an unanswered eligible event into an emergency, ONLY when the person pre-approved it (`auto-sos` consent) and the
 * countdown they were shown has run out. A person who answered ("I'm fine" or "I need help") is never touched, because the
 * claim below only matches events still waiting. Used by the app when its countdown reaches zero and by a scheduled job for
 * the case where the phone was damaged or switched off during the countdown.
 */
export async function autoConfirmEvent(eventId: string, expectedUserId?: string): Promise<{ outcome: "emergency-created" | "not-due" | "no-consent" | "not-waiting"; emergencyId?: string }> {
  const filter: Record<string, unknown> = { _id: eventId, state: "received", autoConfirmAt: { $ne: null, $lte: new Date(Date.now() + 1500) }, type: { $in: Object.keys(EVENT_CATEGORY) } };
  if (expectedUserId) filter.userId = expectedUserId;
  const peek = await DeviceEvent.findOne({ _id: eventId, ...(expectedUserId ? { userId: expectedUserId } : {}) }).lean() as any;
  if (!peek || peek.state !== "received" || !peek.autoConfirmAt) return { outcome: "not-waiting" };
  if (peek.autoConfirmAt.getTime() > Date.now() + 1500) return { outcome: "not-due" };
  const needsDeviceEventsConsent = peek.type !== "sos-hardware-trigger";
  if (!(await hasConsent(String(peek.userId), "auto-sos")) || (needsDeviceEventsConsent && !(await hasConsent(String(peek.userId), "device-events")))) {
    await DeviceEvent.updateOne({ _id: eventId, state: "received" }, { $set: { state: "expired", resolvedAt: new Date() } });
    return { outcome: "no-consent" };
  }
  const claimed = await DeviceEvent.findOneAndUpdate(filter, { $set: { state: "confirmed", autoConfirmed: true, resolvedAt: new Date() } }, { new: true }).lean() as any;
  if (!claimed) return { outcome: "not-waiting" };
  const owner = await User.findById(claimed.userId).select("displayName vipActive").lean() as any;
  try {
    const type = claimed.type as keyof typeof EVENT_CATEGORY;
    const snap = claimed.locationSnapshot;
    const emergency = await createEmergency(
      { id: String(claimed.userId), displayName: owner?.displayName, vipActive: Boolean(owner?.vipActive) },
      { category: EVENT_CATEGORY[type], triggerSource: EVENT_SOURCE[type], note: "Automatic alert: the person did not respond to the safety countdown.", locationSnapshot: snap?.lat !== undefined ? { lat: snap.lat, lng: snap.lng, accuracy: snap.accuracy } : undefined },
      `device-event:${claimed._id}`,
    );
    await DeviceEvent.updateOne({ _id: claimed._id }, { $set: { emergencyId: emergency.id } });
    await AuditLog.create({ actorId: claimed.userId, actorType: "system", action: "device_event.auto_confirmed", resourceType: "device-event", resourceId: String(claimed._id), metadata: { type: claimed.type } });
    return { outcome: "emergency-created", emergencyId: emergency.id };
  } catch (error) {
    // Put it back so the next run (or the app) tries again; an alert must never be lost to a transient failure.
    await DeviceEvent.updateOne({ _id: claimed._id, state: "confirmed" }, { $set: { state: "received", autoConfirmed: false }, $unset: { resolvedAt: "" } });
    throw error;
  }
}
