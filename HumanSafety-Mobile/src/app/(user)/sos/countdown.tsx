import React, { useCallback, useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Location from "expo-location";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/instance";
import type { EmergencyCategory } from "@/api/contracts";
import { Button, Notice, Screen, Text } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";
import { env } from "@/config/env";
import { startAlarm, stopAlarm } from "@/safety/alarm";
import { useSafety } from "@/safety/SafetyProvider";
import { fastLocation, sendSos } from "@/safety/sos";
import { newIdempotencyKey } from "@/utils/ids";

const CATEGORIES: EmergencyCategory[] = ["medical", "accident", "personal-safety", "family", "vehicle", "unsafe", "other"];
type Phase = "counting" | "sending" | "queued" | "rejected";

/**
 * The SOS countdown. A short, loud, cancellable pause so a pocket press or a shake never alerts anyone by accident, then the
 * alert goes out on its own. "Send now" skips the wait. If there is no connection the SOS is kept and sent automatically.
 */
export default function SosCountdown() {
  const { t } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const qc = useQueryClient();
  const { prefs, pendingSos } = useSafety();

  const params = useLocalSearchParams<{ category?: string; source?: string; note?: string }>();
  const category = (CATEGORIES.includes(params.category as EmergencyCategory) ? params.category : "personal-safety") as EmergencyCategory;
  const source = params.source === "hardware" ? "hardware" : "manual";
  const total = prefs?.sosCountdownSeconds ?? 15;
  const shareLocation = prefs?.shareLocationWithSos ?? true;

  const [phase, setPhase] = useState<Phase>("counting");
  const [left, setLeft] = useState(total);
  const [message, setMessage] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey("sos"));
  const fired = useRef(false);
  const [deadlineAt] = useState(() => Date.now() + total * 1000);

  // Asking for location permission here (once) means the very first SOS can already carry a position.
  useEffect(() => {
    if (!shareLocation) return;
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (!p.granted && p.canAskAgain) return Location.requestForegroundPermissionsAsync();
      })
      .catch(() => undefined);
  }, [shareLocation]);

  const send = useCallback(async () => {
    if (fired.current) return;
    fired.current = true;
    stopAlarm();
    setPhase("sending");
    const location = shareLocation ? await fastLocation() : null;
    const outcome = await sendSos({ category, note: params.note, location, triggerSource: source, key: key.current });
    if (outcome.status === "sent") {
      qc.invalidateQueries();
      router.replace({ pathname: "/(user)/sos/[id]", params: { id: outcome.emergency.id } });
      return;
    }
    if (outcome.status === "queued") {
      setPhase("queued");
      return;
    }
    fired.current = false; // a real rejection: allow the person to try again with the same key
    setMessage(outcome.message);
    setPhase("rejected");
  }, [category, params.note, qc, shareLocation, source]);

  useEffect(() => {
    startAlarm().catch(() => undefined);
    return () => stopAlarm();
  }, []);

  useEffect(() => {
    if (phase !== "counting") return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(timer);
        send().catch(() => undefined);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [phase, send, deadlineAt]);

  // Once the offline outbox has delivered the SOS, open it.
  useEffect(() => {
    if (phase !== "queued" || pendingSos !== 0) return;
    api.emergencies
      .get("current")
      .then((e) => router.replace({ pathname: "/(user)/sos/[id]", params: { id: e.id } }))
      .catch(() => undefined);
  }, [phase, pendingSos]);

  const cancel = () => {
    stopAlarm();
    fired.current = true;
    router.back();
  };
  const call = () => void Linking.openURL(`tel:${env.emergencyNumber}`);

  return (
    <Screen
      scroll={false}
      footer={
        <View style={{ gap: s.sm }}>
          {phase === "counting" ? (
            <Button
              title={t("cd.sendNow")}
              variant="destructive"
              icon="alertCircle"
              onPress={() => {
                send().catch(() => undefined);
              }}
            />
          ) : null}
          {phase === "rejected" ? (
            <Button
              title={t("sos.retrySame")}
              variant="destructive"
              icon="alertCircle"
              onPress={() => {
                send().catch(() => undefined);
              }}
            />
          ) : null}
          <Button
            title={t("sos.callNumber", { n: env.emergencyNumber })}
            variant="secondary"
            icon="phone"
            onPress={call}
          />
          {phase === "counting" ? <Button title={t("cd.cancel")} variant="text" onPress={cancel} /> : null}
          {phase === "queued" || phase === "rejected" ? (
            <Button title={t("common.close")} variant="text" onPress={() => router.replace("/(user)/(tabs)/home")} />
          ) : null}
        </View>
      }
    >
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: s.md }}>
        <Text variant="title" color="danger">{t(`cat.${category}`)}</Text>
        {phase === "counting" ? (
          <>
            <Text
              style={{ fontSize: 120, lineHeight: 130, fontFamily: f.xb, color: colors.danger }}
              accessibilityLiveRegion="polite"
            >
              {left}
            </Text>
            <Text style={{ textAlign: "center" }}>{t("cd.body")}</Text>
          </>
        ) : null}
        {phase === "sending" ? (
          <Text variant="heading" style={{ textAlign: "center" }}>{t("cd.sending")}</Text>
        ) : null}
        {phase === "queued" ? (
          <Notice tone="warning" title={t("cd.queued.title")}>{t("cd.queued.body")}</Notice>
        ) : null}
        {phase === "rejected" ? (
          <Notice tone="danger" title={t("cd.rejected.title")}>{message ?? t("err.unknown")}</Notice>
        ) : null}
      </View>
    </Screen>
  );
}