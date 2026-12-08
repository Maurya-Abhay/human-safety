import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, NativeModules, Platform } from "react-native";
import { router } from "expo-router";
import Constants, { AppOwnership } from "expo-constants";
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
import { MotionDetector, PressCounter, ShakeDetector, type Detection } from "./detection";
import { currentSpeed, isProtectionRunning, setSpeed, startProtection, stopProtection } from "./protection";
import { flushPendingSos, fastLocation } from "./sos";
import { readQueue } from "./queue";

export type ProtectionState = "off" | "on" | "permission-needed";
interface SafetyValue {
  prefs: SosPreferences | null;
  prefsLoading: boolean;
  refreshPrefs: () => void;
  pendingSos: number;
  protection: ProtectionState;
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
  const [falseAlerts, setFalseAlerts] = useState(0);
  const busy = useRef(false);
  const settingsRef = useRef(settings);
  useEffect(() => { settingsRef.current = settings; });

  const startSos = useCallback((category = "personal-safety", source: "manual" | "hardware" = "manual") => {
    router.push({ pathname: "/(user)/sos/countdown", params: { category, source } });
  }, []);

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
    if (!on) { await stopProtection(); await prefs.set(PROTECTION_KEY, "0").catch(() => undefined); setProtectionState("off"); return "ok" as const; }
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
        Notifications.scheduleNotificationAsync({ content: { title: t("conf.notif.title"), body: t("conf.notif.body"), data: { type: "safety.confirm", eventId, kind: d.kind, deadline: String(deadline) }, sound: true, ...(Platform.OS === "android" ? { channelId: "safety-alerts", priority: Notifications.AndroidNotificationPriority.MAX } : {}) } as Notifications.NotificationContentInput, trigger: null }).catch(() => undefined);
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

  // ---- speed context for crash detection (a hard impact right after driving speed is far more likely real)
  useEffect(() => {
    if (!crashOn) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    Location.getForegroundPermissionsAsync().then(async (p) => {
      if (!p.granted || cancelled) return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 10 }, (loc) => setSpeed(loc.coords.speed != null && loc.coords.speed >= 0 ? loc.coords.speed : null));
      if (cancelled) { sub.remove(); sub = null; }
    }).catch(() => undefined);
    return () => { cancelled = true; sub?.remove(); };
  }, [crashOn]);

  // ---- volume buttons: three quick presses open the SOS countdown
  useEffect(() => {
    if (!volumeOn || Constants.appOwnership === AppOwnership.Expo) return;
    if (!NativeModules.VolumeManager) {
      console.warn("Volume-button SOS requires a development build with react-native-volume-manager linked. On-screen SOS remains available.");
      return;
    }
    const counter = new PressCounter();
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    import("react-native-volume-manager").then((module) => {
      if (cancelled) return;
      const manager = module.VolumeManager ?? module.default;
      if (!manager?.addVolumeListener) {
        console.warn("Volume-button SOS is unavailable in this build. On-screen SOS remains available.");
        return;
      }
      sub = manager.addVolumeListener(() => { if (counter.press(Date.now())) startSos("personal-safety", "hardware"); });
    }).catch((error: unknown) => {
      console.warn("Volume-button SOS is unavailable in this build.", error);
    });
    return () => { cancelled = true; sub?.remove(); };
  }, [volumeOn, startSos]);

  const value = useMemo<SafetyValue>(() => ({ prefs: settings, prefsLoading: query.isPending && signedIn, refreshPrefs: () => { query.refetch().catch(() => undefined); }, pendingSos, protection, setProtection, startSos, reportFalseAlarm }), [settings, query, signedIn, pendingSos, protection, setProtection, startSos, reportFalseAlarm]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSafety(): SafetyValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSafety outside SafetyProvider");
  return v;
}
