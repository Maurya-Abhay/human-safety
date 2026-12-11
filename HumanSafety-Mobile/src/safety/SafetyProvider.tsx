import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, NativeModules, Platform } from "react-native";
import { router } from "expo-router";
import Constants, { AppOwnership } from "expo-constants";
import { ApiError } from "@/api/errors";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import NetInfo from "@react-native-community/netinfo";
import { Accelerometer } from "expo-sensors";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/instance";
import type { SosPreferences } from "@/api/contracts";
import { useApiQuery } from "@/hooks/useApi";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { prefs } from "@/storage/secure";
import { newIdempotencyKey } from "@/utils/ids";
import { classifySpeed, MotionDetector, ShakeDetector, VolumeHoldDetector, type Detection, type TravelMode } from "./detection";
import { clearProtectionStatusNotification, currentSpeed, isProtectionRunning, publishProtectionStatus, setSpeed, startProtection, stopProtection } from "./protection";
import { flushPendingSos, fastLocation } from "./sos";
import { readQueue } from "./queue";

export type ProtectionState = "off" | "on" | "permission-needed";
interface SafetyValue {
  prefs: SosPreferences | null;
  prefsLoading: boolean;
  refreshPrefs: () => void;
  pendingSos: number;
  protection: ProtectionState;
  activitySyncStatus: "idle" | "synced" | "failed";
  activity: { latitude: number; longitude: number; speedKmh: number | null; mode: TravelMode } | null;
  setProtection: (on: boolean) => Promise<"ok" | "permission-denied" | "failed">;
  /** Opens the SOS countdown (the same screen the on-screen button uses). */
  startSos: (category?: string, source?: "manual" | "hardware") => void;
  reportFalseAlarm: () => Promise<void>;
}
const Ctx = createContext<SafetyValue | null>(null);
const FALSE_ALERTS_KEY = "false-alerts";
const PROTECTION_KEY = "protection-on";

/**
 * Runs the phone-side safety features for a signed-in person: volume-button and shake SOS, crash and fall detection, the
 * offline SOS outbox, and protection mode. Every trigger only OPENS A COUNTDOWN the person can cancel; the alert itself is
 * sent by the countdown screen. Mounted once inside the signed-in user area.
 */
export function SafetyProvider({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const { t } = useI18n();
  const qc = useQueryClient();
  const signedIn = status === "signedIn";
  const query = useApiQuery(["sos-prefs"], () => api.sos.preferences(), { enabled: signedIn, staleTime: 60_000 });
  const settings = query.data ?? null;
  const [pendingSos, setPendingSos] = useState(0);
  const [protection, setProtectionState] = useState<ProtectionState>("off");
  const [activitySyncStatus, setActivitySyncStatus] = useState<SafetyValue["activitySyncStatus"]>("idle");
  const [falseAlerts, setFalseAlerts] = useState(0);
  const [activity, setActivity] = useState<SafetyValue["activity"]>(null);
  const busy = useRef(false);
  const lastActivitySyncAt = useRef(0);
  const settingsRef = useRef(settings);
  useEffect(() => { settingsRef.current = settings; });

  const startHardwareSos = useCallback(async () => {
    const current = settingsRef.current;
    if (busy.current || !current) return;
    busy.current = true;
    const automatic = current.consents.autoSos;
    let eventId = "";
    let deadline = Date.now() + 15_000;
    try {
      const point = current.shareLocationWithSos
        ? await Promise.race([fastLocation().catch(() => null), new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))])
        : null;
      try {
        const event = await api.deviceEvents.create(
          {
            type: "sos-hardware-trigger",
            occurredAt: new Date().toISOString(),
            confirmationRequired: true,
            ...(point ? { locationSnapshot: point } : {}),
            ...(automatic ? { autoConfirmAfterSeconds: 15 } : {}),
          },
          newIdempotencyKey("dev"),
        );
        eventId = event.id;
        if (event.autoConfirmAt) {
          const serverDeadline = Date.parse(event.autoConfirmAt);
          if (Number.isFinite(serverDeadline)) deadline = serverDeadline;
        }
        if (event.action === "emergency-created" && event.emergency) {
          router.replace({ pathname: "/(user)/sos/[id]", params: { id: event.emergency.id } });
          return;
        }
      } catch (error) {
        console.warn(
          "Could not register the hardware SOS event; opening local confirmation.",
          error instanceof ApiError ? error.code : error instanceof Error ? error.name : "unknown",
        );
      }

      const params = {
        eventId,
        kind: "hardware",
        deadline: String(deadline),
        auto: automatic ? "1" : "0",
      };
      if (AppState.currentState !== "active") {
        void Notifications.scheduleNotificationAsync({
          content: {
            title: t("conf.notif.title"),
            body: t("prot.trigger.notif.body"),
            data: { type: "safety.confirm", ...params },
            sound: true,
            ...(Platform.OS === "android" ? { channelId: "safety-alerts-v2", priority: Notifications.AndroidNotificationPriority.MAX } : {}),
          } as Notifications.NotificationContentInput,
          trigger: null,
          identifier: `safety-confirm-${eventId || deadline}`,
        }).catch((error: unknown) => {
          console.warn("Could not show the hardware SOS notification.", error instanceof Error ? error.name : "unknown");
        });
        return;
      }
      router.push({ pathname: "/(user)/safety/confirm", params });
    } finally {
      setTimeout(() => { busy.current = false; }, 15_000);
    }
  }, [t]);

  const startSos = useCallback((category = "personal-safety", source: "manual" | "hardware" = "manual") => {
    if (source === "hardware") {
      void startHardwareSos().catch((error: unknown) => {
        console.warn("Could not start hardware SOS confirmation.", error instanceof Error ? error.name : "unknown");
      });
      return;
    }
    router.push({ pathname: "/(user)/sos/countdown", params: { category, source } });
  }, [startHardwareSos]);

  // ---- offline SOS outbox: retry on start, on reconnect, when the app returns, and every 30 s while something waits
  const flush = useCallback(async () => {
    const before = (await readQueue()).length;
    if (before === 0) { setPendingSos(0); return; }
    const result = await flushPendingSos();
    setPendingSos(result.remaining);
    if (result.sent > 0) qc.invalidateQueries();
  }, [qc]);
  useEffect(() => {
    if (!signedIn) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial outbox check; the state it sets is the pending-count badge
    flush().catch(() => undefined);
    const net = NetInfo.addEventListener((s) => { if (s.isConnected) flush().catch(() => undefined); });
    const app = AppState.addEventListener("change", (s) => { if (s === "active") flush().catch(() => undefined); });
    const timer = setInterval(() => { flush().catch(() => undefined); }, 30_000);
    return () => { net(); app.remove(); clearInterval(timer); };
  }, [signedIn, flush]);

  // ---- remembered false-alarm count (makes detection less sensitive over time)
  useEffect(() => { prefs.get(FALSE_ALERTS_KEY).then((v) => setFalseAlerts(Math.min(6, Number(v) || 0))).catch(() => undefined); }, []);
  const reportFalseAlarm = useCallback(async () => {
    const next = Math.min(6, falseAlerts + 1);
    setFalseAlerts(next);
    await prefs.set(FALSE_ALERTS_KEY, String(next)).catch(() => undefined);
  }, [falseAlerts]);

  // ---- protection mode is restored after a restart if the person had it on (the OS stops foreground services on reboot)
  useEffect(() => {
    if (!signedIn) return;
    (async () => {
      const wanted = (await prefs.get(PROTECTION_KEY).catch(() => null)) === "1";
      if (!wanted) { setProtectionState("off"); return; }
      if (await isProtectionRunning()) { setProtectionState("on"); return; }
      const result = await startProtection({ title: t("prot.notif.title"), body: t("prot.notif.body") });
      setProtectionState(result === "started" ? "on" : "permission-needed");
    })().catch(() => undefined);
  }, [signedIn, t]);
  const setProtection = useCallback(async (on: boolean) => {
    if (!on) {
      try {
        await stopProtection();
      } catch (error) {
        console.warn("Could not stop the Protection Mode location service.", error instanceof Error ? error.name : "unknown");
        return "failed" as const;
      }
      await clearProtectionStatusNotification().catch((error: unknown) => {
        console.warn("Could not dismiss Protection Mode status notification.", error instanceof Error ? error.name : "unknown");
      });
      await api.protectionActivity.clear().catch((error: unknown) => {
        console.warn("Could not clear website activity after Protection Mode stopped.", error instanceof ApiError ? error.code : error instanceof Error ? error.name : "unknown");
      });
      await prefs.set(PROTECTION_KEY, "0").catch(() => undefined);
      setActivity(null);
      setActivitySyncStatus("idle");
      lastActivitySyncAt.current = 0;
      setSpeed(null);
      setProtectionState("off");
      return "ok" as const;
    }
    setActivity(null);
    setActivitySyncStatus("idle");
    lastActivitySyncAt.current = 0;
    setSpeed(null);
    const result = await startProtection({ title: t("prot.notif.title"), body: t("prot.notif.body") });
    if (result !== "started") return result === "permission-denied" ? ("permission-denied" as const) : ("failed" as const);
    await prefs.set(PROTECTION_KEY, "1").catch(() => undefined);
    setProtectionState("on");
    return "ok" as const;
  }, [t]);

  // ---- a suspected crash or fall: record it, then ask the person
  const onDetection = useCallback(async (d: Detection) => {
    if (busy.current || !settingsRef.current) return;
    busy.current = true;
    try {
      const current = settingsRef.current;
      const autoSeconds = current.consents.autoSos ? current.autoSosCountdownSeconds : null;
      const countdown = autoSeconds ?? 30;
      const speed = currentSpeed();
      const point = await Promise.race([fastLocation(), new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))]);
      const type = d.kind === "crash" ? ("crash-suspected" as const) : ("fall-suspected" as const);
      let eventId = "";
      let deadline = Date.now() + countdown * 1000;
      try {
        const created = await api.deviceEvents.create(
          { type, occurredAt: new Date(Date.now() - 1000).toISOString(), confidence: Math.round(d.confidence * 100) / 100, summary: { peakG: Math.round(d.peakG * 10) / 10, ...(speed != null ? { speedKmh: Math.round(speed * 3.6) } : {}) }, ...(point ? { locationSnapshot: point } : {}), ...(autoSeconds ? { autoConfirmAfterSeconds: autoSeconds } : {}) },
          newIdempotencyKey("dev"),
        );
        eventId = created.id;
        if (created.autoConfirmAt) deadline = new Date(created.autoConfirmAt).getTime();
      } catch {
        // No connection or no consent: the countdown still runs locally; at zero the confirm screen sends an SOS through the offline outbox.
      }
      if (AppState.currentState !== "active") {
        Notifications.scheduleNotificationAsync({ identifier: `safety-confirm-${eventId || deadline}`, content: { title: t("conf.notif.title"), body: t("conf.notif.body"), data: { type: "safety.confirm", eventId, kind: d.kind, deadline: String(deadline), auto: autoSeconds ? "1" : "0" }, sound: true, ...(Platform.OS === "android" ? { channelId: "safety-alerts-v2", priority: Notifications.AndroidNotificationPriority.MAX } : {}) } as Notifications.NotificationContentInput, trigger: null }).catch((error: unknown) => {
          console.warn("Could not show the crash/fall confirmation notification.", error instanceof Error ? error.name : "unknown");
        });
      }
      router.push({ pathname: "/(user)/safety/confirm", params: { eventId, kind: d.kind, deadline: String(deadline), auto: autoSeconds ? "1" : "0" } });
    } finally {
      setTimeout(() => { busy.current = false; }, 15_000);
    }
  }, [t]);

  const crashOn = Boolean(signedIn && settings?.crashDetectionEnabled && settings.consents.deviceEvents);
  const fallOn = Boolean(signedIn && settings?.fallDetectionEnabled && settings.consents.deviceEvents);
  const shakeOn = Boolean(signedIn && settings?.shakeSosEnabled);
  const volumeOn = Boolean(signedIn && settings?.hardwareTriggerEnabled);

  useEffect(() => {
    const nativeModule = NativeModules.VolumeManager as { setBackgroundMonitoring?: (enabled: boolean) => void } | undefined;
    nativeModule?.setBackgroundMonitoring?.(Platform.OS === "android" && volumeOn && protection === "on");
    return () => nativeModule?.setBackgroundMonitoring?.(false);
  }, [volumeOn, protection]);

  // ---- accelerometer: crash, fall and shake share one 50 Hz stream, and it stops when nothing needs it
  useEffect(() => {
    if (!crashOn && !fallOn && !shakeOn) return;
    let sub: ReturnType<typeof Accelerometer.addListener> | null = null;
    const motion = new MotionDetector({ crash: crashOn, fall: fallOn, falseAlerts, speedMps: currentSpeed });
    const shake = new ShakeDetector();
    const start = () => {
      if (sub) return;
      Accelerometer.setUpdateInterval(20);
      sub = Accelerometer.addListener(({ x, y, z }) => {
        const sample = { t: Date.now(), x, y, z };
        if (shakeOn && shake.push(sample)) startSos("personal-safety", "hardware");
        const hit = crashOn || fallOn ? motion.push(sample) : null;
        if (hit) onDetection(hit).catch(() => undefined);
      });
    };
    const stop = () => { sub?.remove(); sub = null; };
    start();
    // Without protection mode the OS would not deliver sensor data to a backgrounded app anyway; stop cleanly instead of leaking a listener.
    const app = AppState.addEventListener("change", (s) => { if (s === "active") start(); else if (protection !== "on") stop(); });
    return () => { stop(); app.remove(); };
  }, [crashOn, fallOn, shakeOn, falseAlerts, protection, startSos, onDetection]);

  // ---- live speed and activity: the Home feed only renders while Protection Mode is on.
  const trackLocation = protection === "on";
  useEffect(() => {
    if (!trackLocation) {
      setSpeed(null);
      return;
    }
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    Location.getForegroundPermissionsAsync().then(async (p) => {
      if (!p.granted || cancelled) return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 5 }, (loc) => {
        const { latitude, longitude } = loc.coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
        const speed = loc.coords.speed != null && Number.isFinite(loc.coords.speed) && loc.coords.speed >= 0 ? loc.coords.speed : null;
        setSpeed(speed);
        const nextActivity = {
          latitude,
          longitude,
          speedKmh: speed === null ? null : Math.round(speed * 3.6),
          mode: classifySpeed(speed),
        };
        setActivity(nextActivity);
        if (Date.now() - lastActivitySyncAt.current >= 15_000) {
          lastActivitySyncAt.current = Date.now();
          publishProtectionStatus(nextActivity.mode, nextActivity.speedKmh).catch((error: unknown) => {
            console.warn("Could not update Protection Mode notification.", error instanceof Error ? error.name : "unknown");
          });
          api.protectionActivity.update({
            mode: nextActivity.mode,
            speedKmh: nextActivity.speedKmh,
            location: {
              lat: latitude,
              lng: longitude,
              ...(loc.coords.accuracy != null && Number.isFinite(loc.coords.accuracy) ? { accuracy: loc.coords.accuracy } : {}),
              capturedAt: new Date(loc.timestamp).toISOString(),
            },
          }).then(() => setActivitySyncStatus("synced")).catch((error: unknown) => {
            setActivitySyncStatus("failed");
            console.warn("Could not sync Protection Mode activity to the private dashboard.", error instanceof ApiError ? error.code : error instanceof Error ? error.name : "unknown");
          });
        }
      });
      if (cancelled) { sub.remove(); sub = null; }
    }).catch((error: unknown) => {
      if (!cancelled) console.warn("Live activity location is unavailable.", error instanceof Error ? error.name : "unknown");
    });
    return () => { cancelled = true; sub?.remove(); };
  }, [trackLocation]);

  // ---- volume buttons: infer a three-second hold from repeated volume changes
  useEffect(() => {
    if (!volumeOn || Constants.appOwnership === AppOwnership.Expo) return;
    if (!NativeModules.VolumeManager) {
      console.warn("Volume-button SOS requires a development build with react-native-volume-manager linked. On-screen SOS remains available.");
      return;
    }
    const hold = new VolumeHoldDetector();
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    let lastVolume: number | null = null;
    import("react-native-volume-manager").then((module) => {
      if (cancelled) return;
      const manager = module.VolumeManager ?? module.default;
      if (!manager?.addVolumeListener) {
        console.warn("Volume-button SOS is unavailable in this build. On-screen SOS remains available.");
        return;
      }
      sub = manager.addVolumeListener(({ volume }) => {
        if (lastVolume === null) {
          lastVolume = volume;
          return;
        }
        if (volume === lastVolume) return;
        lastVolume = volume;
        const canTriggerInBackground = Platform.OS === "android" && protection === "on";
        if (AppState.currentState !== "active" && !canTriggerInBackground) return;
        if (hold.change(Date.now())) startSos("personal-safety", "hardware");
      });
    }).catch((error: unknown) => {
      console.warn("Volume-button SOS is unavailable in this build.", error);
    });
    return () => { cancelled = true; sub?.remove(); };
  }, [volumeOn, protection, startSos]);

  const value = useMemo<SafetyValue>(() => ({ prefs: settings, prefsLoading: query.isPending && signedIn, refreshPrefs: () => { query.refetch().catch(() => undefined); }, pendingSos, protection, activitySyncStatus, activity, setProtection, startSos, reportFalseAlarm }), [settings, query, signedIn, pendingSos, protection, activitySyncStatus, activity, setProtection, startSos, reportFalseAlarm]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSafety(): SafetyValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSafety outside SafetyProvider");
  return v;
}
