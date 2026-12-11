import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { api } from "@/api/instance";

export type PushResult = "registered" | "permission-denied" | "unsupported-ios" | "not-a-device" | "failed";

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  /* eslint-disable import/namespace -- AndroidImportance is exported via `export *` (verified in SDK 58 typings) */
  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync("safety-alerts-v2", {
      name: "Safety alerts",
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      vibrationPattern: [0, 250, 250, 250],
    }).catch(() => undefined);
    Notifications.setNotificationChannelAsync("protection-activity", {
      name: "Protection activity",
      importance: Notifications.AndroidImportance.LOW,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      showBadge: false,
      sound: null,
    }).catch(() => undefined);
    Notifications.setNotificationChannelAsync("default", { name: "General", importance: Notifications.AndroidImportance.DEFAULT }).catch(() => undefined);
  }
  /* eslint-enable import/namespace */
}

export const getPushPermission = async () => (await Notifications.getPermissionsAsync()).status;

/**
 * Registers this install for push. The backend accepts ONLY provider "fcm" with a raw FCM token: on Android that is
 * what getDevicePushTokenAsync returns; on iOS it returns an APNs token, which the backend cannot use (gap G-05), so
 * iOS relies on the in-app inbox until the backend/Firebase iOS path exists. A prompt is shown only when `prompt` is true
 * (after the pre-permission explanation screen).
 */
export async function registerForPush(prompt: boolean): Promise<PushResult> {
  if (!Device.isDevice) return "not-a-device";
  try {
    let status = await getPushPermission();
    if (status !== "granted" && prompt) status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return "permission-denied";
    const token = await Notifications.getDevicePushTokenAsync();
    if (token.type !== "android" || typeof token.data !== "string") return "unsupported-ios";
    await api.devices.setPushToken(token.data);
    return "registered";
  } catch {
    return "failed";
  }
}
