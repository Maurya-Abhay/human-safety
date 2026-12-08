import React, { useCallback, useEffect, useState } from "react";
import { Linking, Platform, View } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import * as Location from "expo-location";
import { useFocusEffect } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { env } from "@/config/env";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import type { TKey } from "@/localization/en";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { isStale, readQueue, type QueuedSos } from "@/safety/queue";
import {
  buildSmsFallback,
  loadLastKnown,
  loadOfflineCard,
  locationFreshness,
  saveLastKnown,
  saveOfflineCard,
  syncState,
  type LastKnown,
  type OfflineCard,
} from "@/safety/offline-card";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

/** What works without internet, what does not, and what is waiting to be sent. Never claims a remote alert was sent. */
export default function OfflineEmergency() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { user } = useAuth();

  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<QueuedSos[]>([]);
  const [card, setCard] = useState<OfflineCard | null>(null);
  const [last, setLast] = useState<LastKnown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sub = NetInfo.addEventListener((st) => {
      setOnline(st.isConnected !== false && st.isInternetReachable !== false);
    });
    return () => sub();
  }, []);

  const refresh = useCallback(async () => {
    setQueue(await readQueue());
    setCard(await loadOfflineCard());
    setLast(await loadLastKnown());
    // GPS works without internet on most phones; getLastKnownPosition needs no network at all.
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.granted) {
        const p =
          (await Location.getLastKnownPositionAsync()) ??
          (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null));
        if (p) {
          const point = {
            lat: p.coords.latitude,
            lng: p.coords.longitude,
            accuracy: p.coords.accuracy ?? undefined,
            capturedAt: new Date(p.timestamp).toISOString(),
          };
          await saveLastKnown(point);
          setLast(point as LastKnown);
        }
      }
    } catch {
      /* keep the previously saved position */
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  async function saveCopy() {
    setBusy(true);
    setError(null);
    try {
      await saveOfflineCard(await api.profile.emergencyDetails());
      setCard(await loadOfflineCard());
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  }

  const state = syncState(online, queue.length);
  const fresh = last ? locationFreshness(last.capturedAt) : null;
  const sms = buildSmsFallback(
    user?.displayName ?? "",
    last,
    Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web"
  );

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone={online ? "info" : "warning"} title={t(`offline.state.${state}` as TKey)}>
          {t("offline.limits")}
        </Notice>

        <Button
          title={t("sos.callNumber", { n: env.emergencyNumber })}
          variant="secondary"
          icon="phone"
          onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
        />

        <Section title={t("offline.queue")}>
          <View style={{ gap: s.xs }}>
            <Card>
              {queue.length === 0 ? (
                <Text color="muted">{t("offline.queue.empty")}</Text>
              ) : (
                queue.map((q) => (
                  <Row
                    key={q.key}
                    icon="clock"
                    title={t("offline.queue.item", { when: formatDateTime(q.queuedAt, locale) })}
                    subtitle={isStale(q) ? t("offline.queue.stale") : t("offline.queue.waiting")}
                    badge={
                      <Badge
                        tone={isStale(q) ? "danger" : "warning"}
                        label={isStale(q) ? t("offline.queue.staleBadge") : t("offline.queue.queued")}
                      />
                    }
                  />
                ))
              )}
            </Card>
            <Text variant="caption" color="muted">{t("offline.queue.note")}</Text>
          </View>
        </Section>

        <Section title={t("offline.location")}>
          <Card>
            {last ? (
              <View style={{ gap: s.sm }}>
                <Row
                  icon="mapPin"
                  title={`${last.lat.toFixed(5)}, ${last.lng.toFixed(5)}`}
                  subtitle={`${t("offline.captured")}: ${formatDateTime(last.capturedAt, locale)}${last.accuracy ? ` · ±${Math.round(last.accuracy)} m` : ""}`}
                  badge={
                    <Badge
                      tone={fresh === "fresh" ? "success" : "warning"}
                      label={t(`offline.fresh.${fresh}` as TKey)}
                    />
                  }
                />
                {fresh !== "fresh" ? <Notice tone="warning">{t("offline.staleWarning")}</Notice> : null}
              </View>
            ) : (
              <Text color="muted">{t("offline.location.none")}</Text>
            )}
          </Card>
        </Section>

        <Section title={t("offline.card")}>
          <View style={{ gap: s.sm }}>
            <Card>
              {card?.details ? (
                <>
                  <Row
                    icon="cross"
                    title={`${t("offline.blood")}: ${card.details.bloodGroup || "—"}`}
                    subtitle={`${t("offline.saved")}: ${formatDateTime(card.savedAt, locale)}`}
                  />
                  {card.details.allergies.length ? (
                    <Row icon="alert" title={t("offline.allergies")} subtitle={card.details.allergies.join(", ")} />
                  ) : null}
                  {card.details.conditions.length ? (
                    <Row icon="info" title={t("offline.conditions")} subtitle={card.details.conditions.join(", ")} />
                  ) : null}
                  {card.details.medications.length ? (
                    <Row icon="file" title={t("offline.medications")} subtitle={card.details.medications.join(", ")} />
                  ) : null}
                </>
              ) : (
                <Text color="muted">{t("offline.card.none")}</Text>
              )}
            </Card>
            <Button
              title={t("offline.card.save")}
              variant="secondary"
              icon="refresh"
              loading={busy}
              disabled={!online}
              onPress={() => void saveCopy()}
            />
            <Text variant="caption" color="muted">{t("offline.card.privacy")}</Text>
            {error ? <Notice tone="danger">{error}</Notice> : null}
          </View>
        </Section>

        <Section title={t("offline.sms")}>
          <View style={{ gap: s.sm }}>
            <Notice tone="info">{t("offline.sms.note")}</Notice>
            <Button
              title={t("offline.sms.open")}
              variant="secondary"
              icon="message"
              onPress={() => void Linking.openURL(sms.url)}
            />
          </View>
        </Section>
      </View>
    </Screen>
  );
}