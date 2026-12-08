import React, { useState } from "react";
import { Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ConfirmDialog, ErrorState, Loading, Notice, Row, Screen, Section, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { emergencyTone, keyOf, recipientTone } from "@/features/shared/status";
import { env } from "@/config/env";
import { useForegroundTracker } from "@/permissions/useForegroundTracker";

export default function SosStatus() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id, voiceCallStatus } = useLocalSearchParams<{
    id: string;
    voiceCallStatus?: "off" | "provider-unavailable" | "queued" | "no-eligible-contacts";
  }>();

  const detail = useApiQuery(["emergency", id], () => api.emergencies.get(id), { refetchInterval: 15_000 });
  const recips = useApiQuery(["emergency", id, "recipients"], () => api.emergencies.recipients(id), { refetchInterval: 15_000 });

  const [dialog, setDialog] = useState<null | "cancel" | "resolve">(null);
  const [reason, setReason] = useState("");
  const inv = [["emergency"], ["emergencies"]];

  const cancel = useApiMutation((r: string) => api.emergencies.cancel(id, r), {
    invalidate: inv,
    onSuccess: () => setDialog(null),
  });
  const resolve = useApiMutation(() => api.emergencies.resolve(id), {
    invalidate: inv,
    onSuccess: () => setDialog(null),
  });
  const resendEmail = useApiMutation(() => api.emergencies.resendEmail(id), {
    invalidate: [["emergency", id, "recipients"]],
  });

  const activeNow = detail.data ? detail.data.state === "active" || detail.data.state === "created" : false;
  // Hooks must run on every render, so the live-location tracker sits above the early returns below.
  const live = useForegroundTracker(activeNow, (point) => api.emergencies.postLocation(id, point), {
    timeIntervalMs: 10_000,
    distanceIntervalM: 10,
    minGapMs: 10_000,
  });

  if (detail.isPending) return <Screen><Loading /></Screen>;
  if (detail.isError) return <Screen><ErrorState message={describeError(detail.error, t)} onRetry={() => detail.refetch()} /></Screen>;

  const e = detail.data;
  const isActive = e.state === "active" || e.state === "created";
  const rows = recips.data?.items ?? [];
  // While the SOS is active the newest position goes to the server about every 15 s, so contacts and the organizations you
  // allowed see where you are now. Foreground only; protection mode keeps the app alive with the screen off.
  const orgs = e.organizations ?? [];

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{t(keyOf("cat", e.category))}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={emergencyTone[e.state] ?? "neutral"} label={t(keyOf("emState", e.state))} />
            </View>
            <Text variant="small" color="muted">{formatDateTime(e.createdAt, locale)}</Text>
            {e.note ? <Text>{e.note}</Text> : null}
            {e.reason ? <Text variant="small" color="muted">{t("sos.reason")}: {e.reason}</Text> : null}
          </View>
        </Card>

        <Notice tone="info">{t("sos.notice")}</Notice>
        {voiceCallStatus === "queued" ? <Notice tone="info">{t("sos.voice.queued")}</Notice> : null}
        {voiceCallStatus === "provider-unavailable" ? <Notice tone="warning">{t("sos.voice.unavailable")}</Notice> : null}
        {voiceCallStatus === "no-eligible-contacts" ? <Notice tone="info">{t("sos.voice.noEligible")}</Notice> : null}
        {isActive ? (
          <Notice tone={live.status === "sending" ? "success" : "warning"}>
            {live.status === "sending" ? t("sos.live.on") : t("sos.live.off")}
          </Notice>
        ) : null}

        {orgs.length ? (
          <Section title={t("sos.orgs")}>
            <View style={{ gap: s.xs }}>
              <Card>
                {orgs.map((o) => (
                  <Row
                    key={o.requestId}
                    icon="building"
                    title={o.name ?? t("sos.org.unknown")}
                    subtitle={`${o.orgType ? t(`orgType.${o.orgType}`) : ""}${o.automatic ? ` · ${t("sos.org.auto")}` : ""}`}
                    badge={
                      <Badge
                        tone={o.state === "accepted" || o.state === "in-progress" ? "success" : o.state === "declined" ? "danger" : "neutral"}
                        label={t(`reqState.${o.state}` as never)}
                      />
                    }
                  />
                ))}
              </Card>
              <Text variant="caption" color="muted">{t("sos.orgs.note")}</Text>
            </View>
          </Section>
        ) : null}

        <Section title={t("sos.recipients")}>
          <View style={{ gap: s.sm }}>
            {rows.length === 0 ? (
              <Notice tone="warning">{t("sos.noRecipientsQueued")}</Notice>
            ) : (
              <Card>
                {rows.map((r, i) => (
                  <Row
                    key={r.id}
                    icon="send"
                    title={`${t("sos.recipient", { n: i + 1 })} · ${r.channel}`}
                    subtitle={`${t(keyOf("recState", r.state))}${r.response ? ` · ${t(keyOf("recResp", r.response))}` : ""}${r.acknowledgedAt ? ` · ${formatDateTime(r.acknowledgedAt, locale)}` : ""}`}
                    badge={<Badge tone={recipientTone[r.state] ?? "neutral"} label={t(keyOf("recShort", r.state))} />}
                  />
                ))}
              </Card>
            )}
            <Text variant="caption" color="muted">{t("sos.states.note")}</Text>
            {isActive ? (
              <Button
                title={t("sos.resendEmail")}
                variant="secondary"
                loading={resendEmail.isPending}
                onPress={() => resendEmail.mutate(undefined)}
              />
            ) : null}
            {resendEmail.data ? (
              <Notice tone="success">{t("sos.emailQueued", { n: resendEmail.data.queued })}</Notice>
            ) : null}
          </View>
        </Section>

        {isActive ? (
          <View style={{ gap: s.sm }}>
            <Button
              title={t("sos.requestOrg")}
              variant="secondary"
              icon="building"
              onPress={() => router.push({ pathname: "/(user)/service-requests/new", params: { emergencyId: e.id } })}
            />
            <Button
              title={t("sos.callNumber", { n: env.emergencyNumber })}
              variant="secondary"
              icon="phone"
              onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
            />
            <Button title={t("sos.resolve")} icon="check" onPress={() => setDialog("resolve")} />
            <Button title={t("sos.cancel")} variant="text" onPress={() => setDialog("cancel")} />
          </View>
        ) : null}
      </View>

      <ConfirmDialog
        visible={dialog === "cancel"}
        title={t("sos.cancel.title")}
        message={t("sos.cancel.body")}
        confirmLabel={t("sos.cancel")}
        destructive
        loading={cancel.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => reason.trim().length >= 2 && cancel.mutate(reason.trim())}
      >
        <TextField label={t("sos.cancel.reason")} value={reason} onChangeText={setReason} maxLength={500} />
      </ConfirmDialog>

      <ConfirmDialog
        visible={dialog === "resolve"}
        title={t("sos.resolve.title")}
        message={t("sos.resolve.body")}
        confirmLabel={t("sos.resolve")}
        loading={resolve.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => resolve.mutate(undefined)}
      />
    </Screen>
  );
}