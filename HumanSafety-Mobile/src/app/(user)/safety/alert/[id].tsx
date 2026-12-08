import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ErrorState, Loading, Notice, Screen, Section, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { emergencyTone, keyOf } from "@/features/shared/status";
import { env } from "@/config/env";
import { LocationMap } from "@/components/ui/LocationMap";
import { useToast } from "@/providers/ToastProvider";

/** An alert a trusted contact sent me: where they are now, how to reach them, and a one-tap answer. */
export default function AlertDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [tracking, setTracking] = useState(false);

  const q = useApiQuery(["incoming-alert", id], () => api.emergencies.incomingGet(id), {
    refetchInterval: tracking ? 5_000 : 10_000,
  });

  const answer = useApiMutation(
    (v: { recipientId: string; status: "seen" | "safe" | "needs-help" }) =>
      api.emergencies.acknowledge(id, v.recipientId, v.status),
    { invalidate: [["incoming-alert"], ["incoming-alerts"]] }
  );

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) {
    return (
      <Screen>
        <ErrorState message={describeError(q.error, t)} onRetry={() => { void q.refetch(); }} />
      </Screen>
    );
  }

  const a = q.data;
  const active = a.state === "active" || a.state === "created";

  const openMap = () => {
    if (!a.location) return;
    const { lat, lng } = a.location;
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`).catch(() =>
      toast.show(t("map.openError"), "danger")
    );
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{a.ownerName}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={emergencyTone[a.state] ?? "neutral"} label={t(keyOf("emState", a.state))} />
            </View>
            <Text>
              {t(keyOf("cat", a.category))}
              {a.triggerSource === "crash"
                ? ` · ${t("alerts.crash")}`
                : a.triggerSource === "fall"
                  ? ` · ${t("alerts.fall")}`
                  : ""}
            </Text>
            <Text variant="small" color="muted">{formatDateTime(a.createdAt, locale)}</Text>
            {a.note ? <Text>{a.note}</Text> : null}
          </View>
        </Card>

        {active ? (
          <Section title={t("alerts.where")}>
            <View style={{ gap: s.sm }}>
              {a.location ? (
                <Card>
                  <View style={{ gap: s.sm }}>
                    {a.location.capturedAt ? (
                      <Text variant="small" color="muted">
                        {t("alerts.updated")} {formatDateTime(a.location.capturedAt, locale)}
                      </Text>
                    ) : null}
                    <LocationMap
                      latitude={a.location.lat}
                      longitude={a.location.lng}
                      title={a.ownerName}
                      openMapsLabel={t("map.openGoogle")}
                      onOpenMaps={openMap}
                    />
                    <Button
                      title={tracking ? t("map.stopTracking") : t("map.track")}
                      variant="secondary"
                      icon="navigation"
                      onPress={() => setTracking((current) => !current)}
                    />
                  </View>
                </Card>
              ) : (
                <Notice tone="warning">{t("alerts.noLocation")}</Notice>
              )}

              {a.ownerPhone ? (
                <Button
                  title={t("alerts.call", { name: a.ownerName })}
                  variant="secondary"
                  icon="phone"
                  onPress={() => void Linking.openURL(`tel:${a.ownerPhone}`)}
                />
              ) : null}

              <Button
                title={t("sos.callNumber", { n: env.emergencyNumber })}
                variant="destructive"
                icon="phone"
                onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
              />
            </View>
          </Section>
        ) : (
          <Notice tone="info">{t("alerts.ended")}</Notice>
        )}

        <Section title={t("alerts.respond")}>
          <View style={{ gap: s.sm }}>
            {a.myResponse ? (
              <Notice tone="success">{t("alerts.responded", { r: t(keyOf("recResp", a.myResponse)) })}</Notice>
            ) : null}
            <Button
              title={t("alerts.seen")}
              variant="secondary"
              loading={answer.isPending}
              onPress={() => answer.mutate({ recipientId: a.recipientId, status: "seen" })}
            />
            <Button
              title={t("alerts.safe")}
              icon="check"
              loading={answer.isPending}
              onPress={() => answer.mutate({ recipientId: a.recipientId, status: "safe" })}
            />
            <Button
              title={t("alerts.needsHelp")}
              variant="destructive"
              icon="alertCircle"
              loading={answer.isPending}
              onPress={() => answer.mutate({ recipientId: a.recipientId, status: "needs-help" })}
            />
          </View>
        </Section>

        <Text variant="caption" color="muted">{a.notice}</Text>
      </View>
    </Screen>
  );
}