import React from "react";
import { api } from "@/api/instance";
import { Badge, Card, ErrorState, Loading, Row, Screen, Text, Button } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useOrg } from "@/features/org/useOrg";
import { keyOf } from "@/features/shared/status";
import { describeError } from "@/utils/errors-ui";
import { router } from "expo-router";

export default function OrgProfileScreen() {
  const { t } = useI18n();
  const { orgId, isAdmin } = useOrg();
  const q = useApiQuery(["org-profile"], () => api.org.profile(orgId));
  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) return <Screen><ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} /></Screen>;
  const p = q.data;
  return (
    <Screen>
      <Card><Text variant="heading">{p.name}</Text><Text color="muted">{t(`orgType.${p.orgType}`)} · {t(keyOf("orgApplications.category", p.category))}</Text><Badge tone={p.availability.state === "available" ? "success" : "warning"} label={t(`avail.${p.availability.state}`)} /></Card>
      <Card>
        {p.address ? <Row icon="mapPin" title={p.address} /> : null}
        {p.phone ? <Row icon="phone" title={p.phone} /> : null}
        {p.operatingHours ? <Row icon="clock" title={p.operatingHours} /> : null}
        {p.services.map((s) => <Row key={s} icon="check" title={s} />)}
      </Card>
      {isAdmin ? <Button title={t("orgp.edit")} variant="secondary" onPress={() => router.push("/(organization)/services/edit")} /> : null}
    </Screen>
  );
}
