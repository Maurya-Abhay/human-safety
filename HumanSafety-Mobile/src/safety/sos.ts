import * as Location from "expo-location";
import { api } from "@/api/instance";
import { isApiError } from "@/api/errors";
import type { Coordinates, EmergencyCategory, EmergencyCreated, EmergencyInput } from "@/api/contracts";
import { newIdempotencyKey } from "@/utils/ids";
import { enqueue, flushQueue, type QueuedSos } from "./queue";

export type SosOutcome = { status: "sent"; emergency: EmergencyCreated } | { status: "queued"; key: string } | { status: "rejected"; message: string; code: string };

export const isNetworkFailure = (error: unknown) => isApiError(error) && (error.kind === "network" || error.kind === "timeout");

/**
 * Best location available RIGHT NOW without making the person wait: the last known fix if it is under two minutes old,
 * otherwise a fresh fix with a hard 4 second limit. null when permission is missing or no fix arrives (the SOS is sent anyway).
 */
export async function fastLocation(): Promise<Coordinates | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 120_000, requiredAccuracy: 200 });
    if (last) return { lat: last.coords.latitude, lng: last.coords.longitude, accuracy: last.coords.accuracy ?? undefined, capturedAt: new Date(last.timestamp).toISOString() };
    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    return fresh ? { lat: fresh.coords.latitude, lng: fresh.coords.longitude, accuracy: fresh.coords.accuracy ?? undefined, capturedAt: new Date(fresh.timestamp).toISOString() } : null;
  } catch { return null; }
}

/**
 * Sends an SOS and never loses it. Online: created immediately. No signal or a timeout: stored with its Idempotency-Key and
 * retried automatically (see flushPendingSos). A real rejection from the server is reported, not retried.
 */
export async function sendSos(input: { category: EmergencyCategory; note?: string; location?: Coordinates | null; triggerSource?: string; key?: string }): Promise<SosOutcome> {
  const key = input.key ?? newIdempotencyKey("sos");
  const body: EmergencyInput = { category: input.category, ...(input.triggerSource === "hardware" ? { triggerSource: "hardware" as const } : {}), ...(input.note?.trim() ? { note: input.note.trim() } : {}), ...(input.location ? { locationSnapshot: input.location } : {}) };
  try {
    return { status: "sent", emergency: await api.emergencies.create(body, key) };
  } catch (error) {
    if (isNetworkFailure(error)) {
      await enqueue({ key, body, queuedAt: new Date().toISOString(), triggerSource: input.triggerSource ?? "manual" });
      return { status: "queued", key };
    }
    return { status: "rejected", message: isApiError(error) ? error.message : "The alert could not be sent.", code: isApiError(error) ? error.code : "UNKNOWN" };
  }
}

export const flushPendingSos = () => flushQueue((item: QueuedSos) => api.emergencies.create(item.body, item.key), isNetworkFailure);
