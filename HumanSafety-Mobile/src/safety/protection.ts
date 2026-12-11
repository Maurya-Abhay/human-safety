import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";
import { api, client } from "@/api/instance";
import { translate, type Language } from "@/localization/I18nProvider";
import type { TKey } from "@/localization/en";
import { prefs } from "@/storage/secure";
import { classifySpeed } from "./detection";

/**
 * "Protection mode": the person turns it on and Android shows a persistent notification (a foreground service) so the app
 * keeps running with the screen off. That is what lets crash/fall detection and the volume-button SOS keep working in a
 * pocket. It is off by default, started only by the person, and stopped by the same switch. Without it, detection runs only
 * while the app is open. iOS needs the "location" background mode, which shows the blue status bar while it runs.
 */
export const PROTECTION_TASK = "hs-protection";
const ACTIVITY_NOTIFICATION_ID = "hs-protection-activity";
const ACTIVITY_NOTIFICATION_CHANNEL = "protection-activity";
export type KnownSpeed = { speedMps: number | null; at: number };
let lastSpeed: KnownSpeed = { speedMps: null, at: 0 };

export const setSpeed = (speedMps: number | null) => { lastSpeed = { speedMps, at: Date.now() }; };
/** Speed is only trusted for 20 seconds; after that it is "unknown". */
export const currentSpeed = (now = Date.now()) => (now - lastSpeed.at < 20_000 ? lastSpeed.speedMps : null);

export async function publishProtectionStatus(mode: ReturnType<typeof classifySpeed>, speedKmh: number | null) {
  const savedLanguage = await prefs.get("lang");
  const language: Language = savedLanguage === "hi" || savedLanguage === "hinglish" ? savedLanguage : "en";
  const title = translate(language, "prot.notif.title");
  const movement = translate(language, `home.activity.${mode}` as TKey);
  const speed = speedKmh == null ? "" : ` · ${translate(language, "home.activity.speed", { speed: speedKmh })}`;
  if (Platform.OS === "android") {
    /* eslint-disable import/namespace -- Android notification enums are exported through SDK 58's package barrel. */
    await Notifications.setNotificationChannelAsync(ACTIVITY_NOTIFICATION_CHANNEL, {
      name: "Protection activity",
      importance: Notifications.AndroidImportance.LOW,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      showBadge: false,
      sound: null,
    });
    /* eslint-enable import/namespace */
  }
  await Notifications.scheduleNotificationAsync({
    identifier: ACTIVITY_NOTIFICATION_ID,
    content: {
      title,
      body: `${movement}${speed}`,
      data: { type: "protection.activity" },
      autoDismiss: false,
      sticky: true,
      ...(Platform.OS === "android" ? { channelId: ACTIVITY_NOTIFICATION_CHANNEL } : {}),
    },
    trigger: null,
  });
}

export async function clearProtectionStatusNotification() {
  await Notifications.cancelScheduledNotificationAsync(ACTIVITY_NOTIFICATION_ID);
  const presented = await Notifications.getPresentedNotificationsAsync();
  const current = presented.find((item) => item.request.identifier === ACTIVITY_NOTIFICATION_ID);
  if (current) await Notifications.dismissNotificationAsync(current.request.identifier);
}

if (!TaskManager.isTaskDefined(PROTECTION_TASK)) {
  TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(PROTECTION_TASK, async ({ data, error }) => {
    if (error) {
      console.warn("Protection Mode location task failed.", error.message);
      return;
    }
    const latest = data?.locations?.[data.locations.length - 1];
    if (!latest) return;
    const speed = latest.coords.speed != null && latest.coords.speed >= 0 ? latest.coords.speed : null;
    const mode = classifySpeed(speed);
    const speedKmh = speed === null ? null : Math.round(speed * 3.6);
    setSpeed(speed);
    await publishProtectionStatus(mode, speedKmh).catch((notificationError: unknown) => {
      console.warn("Could not update the Protection Mode notification.", notificationError instanceof Error ? notificationError.name : "unknown");
    });
    try {
      if (!client.hasSession && !(await client.restore())) return;
      await api.protectionActivity.update({
        mode,
        speedKmh,
        location: {
          lat: latest.coords.latitude,
          lng: latest.coords.longitude,
          ...(latest.coords.accuracy != null ? { accuracy: latest.coords.accuracy } : {}),
          capturedAt: new Date(latest.timestamp).toISOString(),
        },
      });
    } catch (syncError) {
      console.warn("Could not sync background Protection Mode activity.", syncError instanceof Error ? syncError.name : "unknown");
    }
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
  if (await isProtectionRunning()) await Location.stopLocationUpdatesAsync(PROTECTION_TASK);
}
