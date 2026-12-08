import React from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, Notice, Row } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useLocationShare } from "@/providers/LocationShareProvider";
import { formatDateTime } from "@/utils/format";
import { keyOf } from "@/features/shared/status";

export default function Shares() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const live = useLocationShare();
  const q = usePaged(["shares"], (c) => api.location.list(c));

  return (
    <PagedList
      query={q}
      emptyIcon="mapPin"
      emptyTitle={t("loc.empty.title")}
      emptyBody={t("loc.empty.body")}
      header={
        <View style={{ paddingTop: s.md, gap: s.sm, marginBottom: s.sm }}>
          <Notice tone="info">{t("loc.note.foreground")}</Notice>
          {live.activeShareId ? (
            <Notice tone="success">
              {live.status === "sending" ? t("loc.status.sending") : t(keyOf("trk", live.status))}
            </Notice>
          ) : null}
          <Button
            title={t("loc.start")}
            icon="mapPin"
            onPress={() => router.push("/(user)/location/start")}
          />
        </View>
      }
      renderItem={(item) => (
        <Card key={item.id}>
          <Row
            icon="mapPin"
            title={item.purpose}
            subtitle={`${t(`prec.${item.precision}`)} · ${t("loc.expires")}: ${formatDateTime(item.expiresAt, locale)}`}
            badge={
              <Badge
                tone={item.state === "active" ? "success" : item.state === "paused" ? "warning" : "neutral"}
                label={t(keyOf("shareState", item.state))}
              />
            }
            onPress={() => router.push({ pathname: "/(user)/location/[id]", params: { id: item.id } })}
          />
        </Card>
      )}
    />
  );
}