import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ConfirmDialog, Loading, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useLocationShare } from "@/providers/LocationShareProvider";
import { formatDateTime } from "@/utils/format";
import { keyOf } from "@/features/shared/status";

export default function ShareDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();
  const live = useLocationShare();

  const list = useApiQuery(["shares", "detail"], () => api.location.list());
  const latest = useApiQuery(["share", id, "latest"], () => api.location.latest(id), { refetchInterval: 30_000 });
  const log = useApiQuery(["share", id, "log"], () => api.location.accessLog(id));
  const [confirm, setConfirm] = useState(false);

  const share = list.data?.items.find((item) => item.id === id);
  const inv = [["shares"], ["share", id], ["paged"]];

  const patch = useApiMutation(
    (b: { state?: "active" | "paused"; precision?: "approximate" | "precise"; extendByMinutes?: number }) =>
      api.location.update(id, b),
    {
      invalidate: inv,
      onSuccess: (r) => {
        if (r.state === "active") live.attach(id);
        else if (live.activeShareId === id) live.detach();
      },
    }
  );

  const stop = useApiMutation(() => api.location.stop(id), {
    invalidate: inv,
    onSuccess: () => {
      if (live.activeShareId === id) live.detach();
      setConfirm(false);
      router.back();
    },
  });

  if (list.isPending || latest.isPending) return <Screen><Loading /></Screen>;

  const state = latest.data?.state ?? share?.state ?? "expired";
  const open = state === "active" || state === "paused";
  const streaming = live.activeShareId === id;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{share?.purpose ?? t("loc.detail")}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={state === "active" ? "success" : state === "paused" ? "warning" : "neutral"} label={t(keyOf("shareState", state))} />
            </View>
            <Text variant="small" color="muted">
              {t("loc.expires")}: {formatDateTime(latest.data?.expiresAt ?? share?.expiresAt, locale)} ·{" "}
              {t(`prec.${latest.data?.precision ?? share?.precision ?? "approximate"}`)}
            </Text>
            {latest.data?.latest ? (
              <Text variant="small">
                {t("loc.lastPoint")}: {formatDateTime(latest.data.latest.capturedAt, locale)}
                {latest.data.latest.accuracy ? ` · ±${Math.round(latest.data.latest.accuracy)} m` : ""}
              </Text>
            ) : (
              <Text variant="small" color="muted">{t("loc.noPoint")}</Text>
            )}
            {state === "expired" ? <Text variant="small" color="muted">{t("loc.expired")}</Text> : null}
          </View>
        </Card>

        {open ? (
          <View style={{ gap: s.sm }}>
            <Notice tone={streaming && live.status === "sending" ? "success" : "warning"}>
              {streaming
                ? live.status === "sending"
                  ? `${t("loc.status.sending")}${live.lastSentAt ? ` · ${formatDateTime(live.lastSentAt, locale)}` : ""}`
                  : t(keyOf("trk", live.status))
                : t("loc.notStreaming")}
            </Notice>
            {state === "active" && !streaming ? (
              <Button title={t("loc.resumeSending")} variant="secondary" onPress={() => live.attach(id)} />
            ) : null}
            <Button
              title={state === "paused" ? t("loc.resume") : t("loc.pause")}
              variant="secondary"
              icon={state === "paused" ? "navigation" : "pause"}
              loading={patch.isPending}
              onPress={() => patch.mutate({ state: state === "paused" ? "active" : "paused" })}
            />
            <Button
              title={t("loc.extend")}
              variant="secondary"
              loading={patch.isPending}
              onPress={() => patch.mutate({ extendByMinutes: 30 })}
            />
            <Button title={t("loc.stop")} variant="destructive" icon="stop" onPress={() => setConfirm(true)} />
          </View>
        ) : null}

        <Section title={t("loc.accessLog")}>
          <Card>
            {log.data?.items.length ? (
              log.data.items.map((entry, idx) => (
                <Row key={idx} icon="eye" title={entry.reader} subtitle={formatDateTime(entry.at, locale)} />
              ))
            ) : (
              <Text color="muted">{t("loc.accessLog.empty")}</Text>
            )}
          </Card>
        </Section>
      </View>

      <ConfirmDialog
        visible={confirm}
        title={t("loc.stop")}
        message={t("loc.stop.body")}
        confirmLabel={t("loc.stop")}
        destructive
        loading={stop.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => stop.mutate(undefined)}
      />
    </Screen>
  );
}