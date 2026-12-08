import { prefs } from "@/storage/secure";
import type { Coordinates, EmergencyDetails } from "@/api/contracts";

/**
 * Local emergency data for use without internet. Everything here is stored only in the OS keystore on this phone,
 * the medical copy is opt-in (the person taps "Save a copy"), and it is deleted on sign-out or account switch.
 * Reading it never needs the network. Nothing here sends anything anywhere.
 */
export type OfflineCard = { savedAt: string; details: Pick<EmergencyDetails, "bloodGroup" | "allergies" | "conditions" | "medications"> | null };
export type LastKnown = { lat: number; lng: number; accuracy?: number; capturedAt: string };

const CARD_KEY = "offline-card";
const LOC_KEY = "last-known-location";
const LIST_MAX = 6;
const ITEM_MAX = 40;

const clip = (items: string[]) => items.slice(0, LIST_MAX).map((i) => i.slice(0, ITEM_MAX));

export function compactCard(details: EmergencyDetails | null, now = new Date()): OfflineCard {
  return {
    savedAt: now.toISOString(),
    details: details ? { bloodGroup: details.bloodGroup.slice(0, 8), allergies: clip(details.allergies), conditions: clip(details.conditions), medications: clip(details.medications) } : null,
  };
}

export async function saveOfflineCard(details: EmergencyDetails | null) { await prefs.set(CARD_KEY, JSON.stringify(compactCard(details))); }
export async function loadOfflineCard(): Promise<OfflineCard | null> {
  try { const raw = await prefs.get(CARD_KEY); return raw ? (JSON.parse(raw) as OfflineCard) : null; } catch { return null; }
}
export async function saveLastKnown(point: Coordinates) {
  await prefs.set(LOC_KEY, JSON.stringify({ lat: point.lat, lng: point.lng, accuracy: point.accuracy, capturedAt: point.capturedAt ?? new Date().toISOString() } satisfies LastKnown));
}
export async function loadLastKnown(): Promise<LastKnown | null> {
  try { const raw = await prefs.get(LOC_KEY); return raw ? (JSON.parse(raw) as LastKnown) : null; } catch { return null; }
}
export async function clearOfflineData() {
  await Promise.all([prefs.remove(CARD_KEY), prefs.remove(LOC_KEY)]).catch(() => undefined);
}

export type Freshness = "fresh" | "aging" | "stale";
/** A position older than 10 minutes is "aging", older than 60 minutes is "stale": the person may have moved. */
export function locationFreshness(capturedAt: string, now = Date.now()): Freshness {
  const age = now - new Date(capturedAt).getTime();
  if (!Number.isFinite(age) || age > 60 * 60_000) return "stale";
  return age > 10 * 60_000 ? "aging" : "fresh";
}

/**
 * Prefilled text for the person's own messaging app. This only opens the composer: nothing is sent until the person
 * presses send, and it needs a mobile network. It is a manual fallback, never reported as "alert sent".
 */
export function buildSmsFallback(name: string, point: LastKnown | null, platform: "ios" | "android" | "web"): { body: string; url: string } {
  const where = point ? `My last known location (${point.capturedAt}): https://maps.google.com/?q=${point.lat.toFixed(5)},${point.lng.toFixed(5)}` : "My location is not available.";
  const body = `EMERGENCY - I need help. ${name ? `This is ${name}. ` : ""}${where}`.slice(0, 480);
  const separator = platform === "ios" ? "&" : "?";
  return { body, url: `sms:${separator}body=${encodeURIComponent(body)}` };
}

export type SyncState = "online-empty" | "online-pending" | "offline-empty" | "offline-pending";
export function syncState(online: boolean, pending: number): SyncState {
  if (online) return pending > 0 ? "online-pending" : "online-empty";
  return pending > 0 ? "offline-pending" : "offline-empty";
}
