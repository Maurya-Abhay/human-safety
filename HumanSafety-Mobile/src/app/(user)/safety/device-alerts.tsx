import React from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import { Badge, Button, Card, Notice, Row } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { useApiMutation, usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";

/** Lists events delivered by paired hardware/partners. This app does not detect falls or crashes itself. */
export default function DeviceAlerts() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const q = usePaged(["device-events"], (c) => api.deviceEvents.list(c));
  const inv = [["device-events"], ["paged"], ["emergency"]];

  const confirm = useApiMutation((id: string) => api.deviceEvents.confirm(id), { invalidate: inv });
  const dismiss = useApiMutation((id: string) => api.deviceEvents.dismiss(id), { invalidate: inv });

  return (
    <PagedList
      query={q}
      emptyIcon="activity"
      emptyTitle={t("dev.empty")}
      header={
        <View style={{ paddingTop: s.md, marginBottom: s.sm }}>
          <Notice tone="info">{t("dev.note")}</Notice>
        </View>
      }
      renderItem={(e) => (
        <Card key={e.id}>
          <View style={{ gap: s.sm }}>
            <Row
              icon="alert"
              title={t(`devEvent.${e.type}`)}
              subtitle={formatDateTime(e.occurredAt, locale)}
              badge={<Badge tone={e.state === "received" ? "warning" : "neutral"} label={t(`devState.${e.state}`)} />}
            />
            {e.state === "received" ? (
              <View style={{ gap: s.sm }}>
                <Button
                  title={t("dev.confirm")}
                  variant="destructive"
                  loading={confirm.isPending}
                  onPress={() => confirm.mutate(e.id)}
                />
                <Button
                  title={t("dev.dismiss")}
                  variant="secondary"
                  loading={dismiss.isPending}
                  onPress={() => dismiss.mutate(e.id)}
                />
              </View>
            ) : null}
          </View>
        </Card>
      )}
    />
  );
}