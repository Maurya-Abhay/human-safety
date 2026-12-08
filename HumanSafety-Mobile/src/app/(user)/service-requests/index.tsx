import React from "react";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Card, Row } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { formatDateTime } from "@/utils/format";
import { keyOf, requestTone } from "@/features/shared/status";

export default function Requests() {
  const { t, locale } = useI18n();
  const q = usePaged(["requests"], (c) => api.organizations.requests(c));

  return (
    <PagedList
      query={q}
      emptyIcon="clipboard"
      emptyTitle={t("req.empty")}
      renderItem={(r) => (
        <Card key={r.id}>
          <Row
            icon="clipboard"
            title={r.organizationName ?? t("req.title")}
            subtitle={formatDateTime(r.createdAt, locale)}
            badge={
              <Badge
                tone={requestTone[r.state] ?? "neutral"}
                label={t(keyOf("reqState", r.state))}
              />
            }
            onPress={() => router.push({ pathname: "/(user)/service-requests/[id]", params: { id: r.id } })}
          />
        </Card>
      )}
    />
  );
}