import React, { useState } from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import { Badge, Button, Card, ConfirmDialog, ErrorState, Loading, Notice, Row, Screen } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

export default function DevicesScreen() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { signOut } = useAuth();

  const q = useApiQuery(["devices"], () => api.devices.list());
  const [confirm, setConfirm] = useState<null | { id: string } | "all">(null);

  const revoke = useApiMutation((id: string) => api.devices.revoke(id), {
    invalidate: [["devices"]],
    onSuccess: () => setConfirm(null),
  });

  const all = useApiMutation(() => api.auth.logoutAll(), {
    onSuccess: () => {
      setConfirm(null);
      signOut();
    },
  });

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) {
    return (
      <Screen>
        <ErrorState message={describeError(q.error, t)} onRetry={() => { void q.refetch(); }} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("dev.sessions.note")}</Notice>

        <Card>
          {(q.data?.items ?? []).map((d) => (
            <Row
              key={d.id}
              icon="shield"
              title={`${d.label ?? d.platform}${d.current ? ` (${t("dev.thisDevice")})` : ""}`}
              subtitle={`${d.platform} ${d.osVersion ?? ""} · ${t("dev.lastSeen")}: ${formatDateTime(d.lastSeenAt, locale)} · ${d.pushRegistered ? t("dev.push.on") : t("dev.push.off")}`}
              badge={d.current ? <Badge tone="success" label={t("dev.current")} /> : undefined}
              right={
                !d.current ? (
                  <Button title={t("dev.revoke")} variant="text" onPress={() => setConfirm({ id: d.id })} />
                ) : undefined
              }
            />
          ))}
        </Card>

        <Button title={t("dev.logoutAll")} variant="destructive" onPress={() => setConfirm("all")} />
      </View>

      <ConfirmDialog
        visible={!!confirm && confirm !== "all"}
        title={t("dev.revoke")}
        message={t("dev.revoke.body")}
        confirmLabel={t("dev.revoke")}
        destructive
        loading={revoke.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm && confirm !== "all" && revoke.mutate(confirm.id)}
      />

      <ConfirmDialog
        visible={confirm === "all"}
        title={t("dev.logoutAll")}
        message={t("dev.logoutAll.body")}
        confirmLabel={t("dev.logoutAll")}
        destructive
        loading={all.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => all.mutate(undefined)}
      />
    </Screen>
  );
}