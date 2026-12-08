import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

/**
 * "Protection mode": the person turns it on and Android shows a persistent notification (a foreground service) so the app
 * keeps running with the screen off. That is what lets crash/fall detection and the volume-button SOS keep working in a
 * pocket. It is off by default, started only by the person, and stopped by the same switch. Without it, detection runs only
 * while the app is open. iOS needs the "location" background mode, which shows the blue status bar while it runs.
 */
export const PROTECTION_TASK = "hs-protection";
export type KnownSpeed = { speedMps: number | null; at: number };
let lastSpeed: KnownSpeed = { speedMps: null, at: 0 };

export const setSpeed = (speedMps: number | null) => { lastSpeed = { speedMps, at: Date.now() }; };
/** Speed is only trusted for 20 seconds; after that it is "unknown". */
export const currentSpeed = (now = Date.now()) => (now - lastSpeed.at < 20_000 ? lastSpeed.speedMps : null);

if (!TaskManager.isTaskDefined(PROTECTION_TASK)) {
  TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(PROTECTION_TASK, async ({ data, error }) => {
    if (error) return;
    const latest = data?.locations?.[data.locations.length - 1];
    if (latest) setSpeed(latest.coords.speed != null && latest.coords.speed >= 0 ? latest.coords.speed : null);
  });
}

export async function isProtectionRunning(): Promise<boolean> {
  try { return await Location.hasStartedLocationUpdatesAsync(PROTECTION_TASK); } catch { return false; }
}

export async function startProtection(labels: { title: string; body: string }): Promise<"started" | "permission-denied" | "failed"> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return "permission-denied";
    if (await isProtectionRunning()) return "started";
    await Location.startLocationUpdatesAsync(PROTECTION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 15_000,
      distanceInterval: 25,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: { notificationTitle: labels.title, notificationBody: labels.body, killServiceOnDestroy: false },
    });
    return "started";
  } catch { return "failed"; }
}

export async function stopProtection() {
  try { if (await isProtectionRunning()) await Location.stopLocationUpdatesAsync(PROTECTION_TASK); } catch { /* already stopped */ }
}
