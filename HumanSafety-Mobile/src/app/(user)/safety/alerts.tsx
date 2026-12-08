import React from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Card, EmptyState, ErrorState, Loading, Notice, Row, Screen, Section } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";
import { emergencyTone, keyOf } from "@/features/shared/status";

/** Alerts that people who trust me sent, and live location shares started with me. */
export default function Alerts() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const alerts = useApiQuery(["incoming-alerts"], () => api.emergencies.incoming(), { refetchInterval: 15_000 });
  const shares = useApiQuery(["incoming-shares"], () => api.location.incoming(), { refetchInterval: 30_000 });

  if (alerts.isPending) return <Screen><Loading /></Screen>;
  if (alerts.isError) {
    return (
      <Screen>
        <ErrorState message={t("err.unknown")} onRetry={() => { void alerts.refetch(); }} />
      </Screen>
    );
  }

  const items = alerts.data.items;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{alerts.data.notice}</Notice>

        <Section title={t("alerts.title")}>
          {items.length === 0 ? (
            <Card>
              <EmptyState icon="shield" title={t("alerts.none")} body={t("alerts.none.body")} />
            </Card>
          ) : (
            <Card>
              {items.map((a) => (
                <Row
                  key={a.emergencyId}
                  icon="alertCircle"
                  title={`${a.ownerName} · ${t(keyOf("cat", a.category))}`}
                  subtitle={formatDateTime(a.createdAt, locale)}
                  badge={
                    <Badge
                      tone={emergencyTone[a.state] ?? "neutral"}
                      label={a.myResponse ? t(keyOf("recResp", a.myResponse)) : t(keyOf("emState", a.state))}
                    />
                  }
                  onPress={() => router.push({ pathname: "/(user)/safety/alert/[id]", params: { id: a.emergencyId } })}
                />
              ))}
            </Card>
          )}
        </Section>

        {shares.data?.items.length ? (
          <Section title={t("alerts.shares")}>
            <Card>
              {shares.data.items.map((sh) => (
                <Row
                  key={sh.id}
                  icon="mapPin"
                  title={sh.ownerName}
                  subtitle={`${sh.purpose} · ${formatDateTime(sh.expiresAt, locale)}`}
                  onPress={() => router.push({ pathname: "/(user)/location/view/[id]", params: { id: sh.id } })}
                />
              ))}
            </Card>
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}