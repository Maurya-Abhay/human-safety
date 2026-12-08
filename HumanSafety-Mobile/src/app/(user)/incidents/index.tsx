import React from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, Row } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";
import { keyOf } from "@/features/shared/status";

export default function Incidents() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const q = usePaged(["incidents"], (c) => api.incidents.list(c));

  return (
    <PagedList
      query={q}
      emptyIcon="file"
      emptyTitle={t("inc.empty")}
      header={
        <View style={{ paddingTop: s.md, marginBottom: s.sm }}>
          <Button title={t("inc.new")} icon="plus" onPress={() => router.push("/(user)/incidents/new")} />
        </View>
      }
      renderItem={(i) => (
        <Card key={i.id}>
          <Row
            icon="file"
            title={t(keyOf("incCat", i.category))}
            subtitle={formatDateTime(i.createdAt, locale)}
            badge={
              <Badge
                tone={i.status === "more-information" ? "warning" : i.status === "resolved" ? "success" : "info"}
                label={t(keyOf("incState", i.status))}
              />
            }
            onPress={() => router.push({ pathname: "/(user)/incidents/[id]", params: { id: i.id } })}
          />
        </Card>
      )}
    />
  );
}