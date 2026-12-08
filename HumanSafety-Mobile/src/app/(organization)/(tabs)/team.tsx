import React from "react";
import { api } from "@/api/instance";
import { Badge, Card, EmptyState, ErrorState, Loading, Notice, Row, Screen } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useOrg } from "@/features/org/useOrg";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

/** Read-only: the backend exposes member LISTING to admins only; invitations, role changes and removal are admin-console functions (gap G-08). */
export default function Team() {
  const { t, locale } = useI18n();
  const { orgId } = useOrg();
  const q = useApiQuery(["org-members"], () => api.org.members(orgId));
  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) return <Screen><ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} /></Screen>;
  return (
    <Screen>
      <Notice tone="info">{t("team.readOnly")}</Notice>
      {q.data.items.length ? <Card>{q.data.items.map((m) => <Row key={m.id} icon="user" title={m.name} subtitle={`${t(`role.${m.role}`)} · ${t(`mem.${m.availability}`)}${m.lastLocationAt ? ` · ${formatDateTime(m.lastLocationAt, locale)}` : ""}`} badge={<Badge tone={m.status === "active" ? "success" : "warning"} label={t(`memStatus.${m.status}`)} />} />)}</Card> : <EmptyState icon="users" title={t("team.empty")} />}
    </Screen>
  );
}
