import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ConfirmDialog, ErrorState, Loading, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { keyOf, requestTone } from "@/features/shared/status";

export default function RequestDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();

  const q = useApiQuery(["request", id], () => api.organizations.request(id), { refetchInterval: 20_000 });
  const [confirm, setConfirm] = useState(false);

  const cancel = useApiMutation(() => api.organizations.cancelRequest(id), {
    invalidate: [["request"], ["requests"], ["paged"]],
    onSuccess: () => setConfirm(false),
  });

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) {
    return (
      <Screen>
        <ErrorState message={describeError(q.error, t)} onRetry={() => { void q.refetch(); }} />
      </Screen>
    );
  }

  const r = q.data;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{r.organization?.name ?? t("req.detail")}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={requestTone[r.state] ?? "neutral"} label={t(keyOf("reqState", r.state))} />
            </View>
            <Text variant="small" color="muted">{formatDateTime(r.createdAt, locale)}</Text>
            {r.dataScope.length ? (
              <Text variant="small">
                {t("req.shared")}: {r.dataScope.map((sc) => t(`scope.${sc}`)).join(", ")}
              </Text>
            ) : (
              <Text variant="small" color="muted">{t("req.sharedNothing")}</Text>
            )}
            {r.organization?.phone ? (
              <View style={{ paddingTop: s.xs }}>
                <Button
                  title={t("req.callOrg")}
                  variant="secondary"
                  icon="phone"
                  onPress={() => void Linking.openURL(`tel:${r.organization!.phone}`)}
                />
              </View>
            ) : null}
          </View>
        </Card>

        {r.state === "accepted" || r.state === "in-progress" ? (
          <Notice tone="warning">{t("req.accepted.note")}</Notice>
        ) : null}

        {r.tracking ? (
          <Notice tone="info" title={t("req.tracking")}>
            {`${r.tracking.lat.toFixed(4)}, ${r.tracking.lng.toFixed(4)} · ${formatDateTime(r.tracking.capturedAt, locale)}${r.tracking.etaMinutes !== null ? ` · ETA ${r.tracking.etaMinutes} ${t("unit.min")}` : ""}`}
          </Notice>
        ) : null}

        <Section title={t("req.timeline")}>
          <Card>
            {r.updates.map((u) => (
              <Row
                key={u.id}
                icon={u.kind === "eta" ? "clock" : "check"}
                title={
                  u.kind === "status" && u.toState
                    ? t(keyOf("reqState", u.toState))
                    : u.kind === "eta"
                      ? `ETA ${u.etaMinutes} ${t("unit.min")}`
                      : u.kind === "created"
                        ? t("req.created")
                        : (u.note ?? "")
                }
                subtitle={`${formatDateTime(u.at, locale)}${u.kind !== "status" && u.note && u.kind !== "note" ? ` · ${u.note}` : ""}`}
              />
            ))}
          </Card>
        </Section>

        <Notice tone="info">{r.disclaimer}</Notice>

        {r.canCancel ? <Button title={t("req.cancel")} variant="text" onPress={() => setConfirm(true)} /> : null}
      </View>

      <ConfirmDialog
        visible={confirm}
        title={t("req.cancel")}
        message={t("req.cancel.body")}
        confirmLabel={t("req.cancel")}
        destructive
        loading={cancel.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => cancel.mutate(undefined)}
      />
    </Screen>
  );
}