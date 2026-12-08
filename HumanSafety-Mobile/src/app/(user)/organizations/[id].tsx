import React from "react";
import { Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ErrorState, Loading, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

export default function OrgDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();

  const q = useApiQuery(["org", id], () => api.organizations.get(id));

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) return <Screen><ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} /></Screen>;

  const o = q.data;
  const unavailable = o.availability.state === "unavailable";

  return (
    <Screen
      footer={
        <Button
          title={t("req.new")}
          icon="clipboard"
          disabled={unavailable}
          onPress={() => router.push({ pathname: "/(user)/service-requests/new", params: { organizationId: o.id } })}
        />
      }
    >
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{o.name}</Text>
            <Text color="muted">{t(`orgType.${o.orgType}`)}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge
                tone={o.availability.state === "available" ? "success" : o.availability.state === "unavailable" ? "danger" : "warning"}
                label={t(`avail.${o.availability.state}`)}
              />
            </View>
            <Text variant="small" color="muted">
              {o.availability.updatedAt
                ? `${t("org.updated")}: ${formatDateTime(o.availability.updatedAt, locale)}`
                : t("org.updated.unknown")}
            </Text>
            {o.availability.note ? <Text>{o.availability.note}</Text> : null}
          </View>
        </Card>

        {unavailable ? <Notice tone="warning">{t("org.unavailable")}</Notice> : null}

        <Card>
          {o.address ? <Row icon="mapPin" title={o.address} /> : null}
          {o.operatingHours ? <Row icon="clock" title={o.operatingHours} /> : null}
          {o.phone ? <Row icon="phone" title={o.phone} onPress={() => void Linking.openURL(`tel:${o.phone}`)} /> : null}
        </Card>

        {o.services.length ? (
          <Section title={t("org.services")}>
            <Card>
              {o.services.map((service) => (
                <Row key={service} icon="check" title={service} />
              ))}
            </Card>
          </Section>
        ) : null}

        <Notice tone="info">{o.disclaimer}</Notice>
      </View>
    </Screen>
  );
}