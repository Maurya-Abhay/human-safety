import React from "react";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Card, Row } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { formatDateTime } from "@/utils/format";
import { emergencyTone, keyOf } from "@/features/shared/status";

export default function SosHistory() {
  const { t, locale } = useI18n();
  const q = usePaged(["emergencies"], (c) => api.emergencies.list(c));

  return (
    <PagedList
      query={q}
      emptyIcon="alertCircle"
      emptyTitle={t("sos.history.empty")}
      renderItem={(e) => (
        <Card key={e.id}>
          <Row
            icon="alertCircle"
            title={t(keyOf("cat", e.category))}
            subtitle={formatDateTime(e.createdAt, locale)}
            badge={<Badge tone={emergencyTone[e.state] ?? "neutral"} label={t(keyOf("emState", e.state))} />}
            onPress={() => router.push({ pathname: "/(user)/sos/[id]", params: { id: e.id } })}
          />
        </Card>
      )}
    />
  );
}