import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import * as Location from "expo-location";
import type { Coordinates } from "@/api/contracts";

export type TrackerStatus = "off" | "starting" | "sending" | "paused-background" | "permission-lost" | "error";
export type PermissionResult = "granted" | "denied" | "blocked";

export async function ensureForegroundPermission(): Promise<PermissionResult> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return "granted";
  if (!current.canAskAgain) return "blocked";
  const asked = await Location.requestForegroundPermissionsAsync();
  return asked.granted ? "granted" : asked.canAskAgain ? "denied" : "blocked";
}

export async function currentPoint(): Promise<Coordinates | null> {
  try {
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy ?? undefined, capturedAt: new Date(p.timestamp).toISOString() };
  } catch { return null; }
}

/**
 * Battery-conscious FOREGROUND tracking (no background task, no foreground service): a point at most every ~30 s and
 * only after moving ~50 m. Stops when the app leaves the foreground or the permission is revoked, and says so.
 */
export type TrackerOptions = { timeIntervalMs?: number; distanceIntervalM?: number; minGapMs?: number };

export function useForegroundTracker(enabled: boolean, post: (point: Coordinates) => Promise<unknown>, options: TrackerOptions = {}) {
  const { timeIntervalMs = 30_000, distanceIntervalM = 50, minGapMs = 15_000 } = options;
  const [status, setStatus] = useState<TrackerStatus>("off");
  const [lastSentAt, setLastSentAt] = useState<string | null>(null);
  const postRef = useRef(post);
  useEffect(() => { postRef.current = post; });

  useEffect(() => {
    if (!enabled) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    let lastPost = 0;

    const start = async () => {
      if (sub || cancelled) return;
      setStatus("starting");
      const perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) { setStatus("permission-lost"); return; }
      try {
        sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: timeIntervalMs, distanceInterval: distanceIntervalM }, (p) => {
          if (Date.now() - lastPost < minGapMs) return;
          lastPost = Date.now();
          postRef.current({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy ?? undefined, capturedAt: new Date(p.timestamp).toISOString() })
            .then(() => { setLastSentAt(new Date().toISOString()); setStatus("sending"); })
            .catch(() => setStatus("error"));
        });
        if (cancelled) { sub.remove(); sub = null; } else setStatus("sending");
      } catch { setStatus("error"); }
    };
    const stop = () => { sub?.remove(); sub = null; };

    start();
    const appSub = AppState.addEventListener("change", (s) => { if (s === "active") start(); else { stop(); setStatus("paused-background"); } });
    return () => { cancelled = true; stop(); appSub.remove(); };
  }, [enabled, timeIntervalMs, distanceIntervalM, minGapMs]);

  return { status: enabled ? status : ("off" as TrackerStatus), lastSentAt };
}
