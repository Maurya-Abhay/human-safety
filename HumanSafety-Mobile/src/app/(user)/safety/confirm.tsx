import React, { useCallback, useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import * as Notifications from "expo-notifications";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/instance";
import { Button, Notice, Screen, Text } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";
import { env } from "@/config/env";
import { startAlarm, stopAlarm } from "@/safety/alarm";
import { useSafety } from "@/safety/SafetyProvider";
import { fastLocation, isNetworkFailure, sendSos } from "@/safety/sos";

type Phase = "counting" | "working" | "sent" | "queued" | "failed";

/**
 * "Did you crash / fall? Are you OK?" A suspected crash or fall opens this screen with a loud alarm and a countdown.
 * - "I'm OK" cancels it and teaches the detector (fewer false alarms).
 * - "I need help" sends the alert now.
 * - If nobody answers and the person turned on automatic alerts, the alert is sent when the countdown ends. The server also
 *   sends it at the same deadline, so it still goes out if this phone was damaged or switched off in the meantime.
 * - If automatic alerts are off, nothing is sent on timeout and the screen closes.
 */
export default function SafetyConfirm() {
  const { t } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const qc = useQueryClient();
  const { reportFalseAlarm } = useSafety();

  const p = useLocalSearchParams<{ eventId?: string; kind?: string; deadline?: string; auto?: string }>();
  const kind = p.kind === "fall" ? "fall" : p.kind === "hardware" ? "hardware" : "crash";
  const eventId = p.eventId || "";
  const auto = p.auto === "1";

  const [deadline] = useState(() => {
    const requestedDeadline = p.deadline ? Number(p.deadline) : NaN;
    return Number.isFinite(requestedDeadline) ? Math.max(requestedDeadline, Date.now()) : Date.now() + (kind === "hardware" ? 15_000 : 30_000);
  });
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  const [phase, setPhase] = useState<Phase>("counting");
  const done = useRef(false);

  const openEmergency = useCallback(
    (id: string) => {
      void qc.invalidateQueries();
      router.replace({ pathname: "/(user)/sos/[id]", params: { id } });
    },
    [qc]
  );

  /** Local fallback when there is no server record of the event (no connection when it happened). */
  const sendDirect = useCallback(async () => {
    const location = await fastLocation();
    const outcome = await sendSos({
      category: kind === "crash" ? "accident" : kind === "fall" ? "medical" : "personal-safety",
      note: kind === "crash" ? t("conf.note.crash") : kind === "fall" ? t("conf.note.fall") : t("conf.note.hardware"),
      location,
      ...(kind === "hardware" ? { triggerSource: "hardware" as const } : {}),
    });
    if (outcome.status === "sent") return openEmergency(outcome.emergency.id);
    setPhase(outcome.status === "queued" ? "queued" : "failed");
  }, [kind, openEmergency, t]);

  const needHelp = useCallback(async () => {
    if (done.current) return;
    done.current = true;
    stopAlarm();
    setPhase("working");
    try {
      if (eventId) {
        await api.deviceEvents.confirm(eventId);
        const e = await api.emergencies.get("current");
        return openEmergency(e.id);
      }
      await sendDirect();
    } catch (error) {
      if (isNetworkFailure(error)) await sendDirect().catch(() => setPhase("failed"));
      else setPhase("failed");
    }
  }, [eventId, openEmergency, sendDirect]);

  const imOk = async () => {
    if (done.current) return;
    done.current = true;
    stopAlarm();
    if (eventId) await api.deviceEvents.dismiss(eventId).catch(() => undefined);
    await reportFalseAlarm();
    router.replace("/(user)/(tabs)/home");
  };

  const timeUp = useCallback(async () => {
    if (done.current) return;
    done.current = true;
    stopAlarm();
    if (!auto) {
      if (eventId) {
        api.deviceEvents.dismiss(eventId).catch((error: unknown) => {
          console.warn("Could not close the timed-out safety confirmation.", error instanceof Error ? error.name : "unknown");
        });
      }
      router.replace("/(user)/(tabs)/home");
      return;
    }
    setPhase("working");
    try {
      if (eventId) {
        const r = await api.deviceEvents.autoConfirm(eventId);
        if (r.emergencyId) return openEmergency(r.emergencyId);
        return setPhase("sent");
      }
      await sendDirect();
    } catch (error) {
      // With a server record the server's own deadline job sends the alert; a second client-side alert would duplicate it.
      if (eventId && isNetworkFailure(error)) setPhase("sent");
      else if (!eventId) setPhase("failed");
      else setPhase("sent");
    }
  }, [auto, eventId, openEmergency, sendDirect]);

  useEffect(() => {
    void startAlarm().catch(() => undefined);
    Notifications.getPresentedNotificationsAsync()
      .then((items) => Promise.all(items
        .filter((item) => item.request.content.data?.type === "safety.confirm")
        .map((item) => Notifications.dismissNotificationAsync(item.request.identifier))))
      .catch((error: unknown) => console.warn("Could not dismiss the pending safety confirmation notification.", error instanceof Error ? error.name : "unknown"));
    return () => stopAlarm();
  }, []);

  useEffect(() => {
    if (phase !== "counting") return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(timer);
        void timeUp().catch(() => undefined);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [phase, timeUp, deadline]);

  return (
    <Screen
      scroll={false}
      footer={
        <View style={{ gap: s.sm }}>
          {phase === "counting" ? (
            <>
              <Button
                title={t("conf.needHelp")}
                variant="destructive"
                icon="alertCircle"
                onPress={() => {
                  void needHelp().catch(() => undefined);
                }}
              />
              <Button
                title={t("conf.imOk")}
                icon="check"
                onPress={() => {
                  void imOk().catch(() => undefined);
                }}
              />
              <Button
                title={t("sos.callNumber", { n: env.emergencyNumber })}
                variant="secondary"
                icon="phone"
                onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
              />
            </>
          ) : (
            <>
              {phase === "failed" ? (
                <Button
                  title={t("conf.sendNow")}
                  variant="destructive"
                  icon="alertCircle"
                  onPress={() => {
                    done.current = false;
                    void needHelp().catch(() => undefined);
                  }}
                />
              ) : null}
              <Button
                title={t("sos.callNumber", { n: env.emergencyNumber })}
                variant="secondary"
                icon="phone"
                onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
              />
              <Button title={t("common.close")} variant="text" onPress={() => router.replace("/(user)/(tabs)/home")} />
            </>
          )}
        </View>
      }
    >
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: s.md }}>
        <Text variant="heading" color="danger" style={{ textAlign: "center" }}>
          {t(kind === "crash" ? "conf.crash" : kind === "fall" ? "conf.fall" : "conf.hardware")}
        </Text>
        {phase === "counting" ? (
          <>
            <Text
              style={{ fontSize: 110, lineHeight: 120, fontFamily: f.xb, color: colors.danger }}
              accessibilityLiveRegion="polite"
            >
              {left}
            </Text>
            <Text style={{ textAlign: "center" }}>{t(auto ? "conf.body.auto" : "conf.body.manual")}</Text>
          </>
        ) : null}
        {phase === "working" ? <Text variant="title">{t("cd.sending")}</Text> : null}
        {phase === "sent" ? <Notice tone="success" title={t("conf.sent.title")}>{t("conf.sent.body")}</Notice> : null}
        {phase === "queued" ? <Notice tone="warning" title={t("cd.queued.title")}>{t("cd.queued.body")}</Notice> : null}
        {phase === "failed" ? <Notice tone="danger" title={t("cd.rejected.title")}>{t("conf.failed.body")}</Notice> : null}
      </View>
    </Screen>
  );
}