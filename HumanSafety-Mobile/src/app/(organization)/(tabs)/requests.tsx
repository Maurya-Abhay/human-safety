import React, { useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { api } from "@/api/instance";
import { Badge, Card, Chip, ChipRow, Row, Notice } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useOrg } from "@/features/org/useOrg";
import { ACTIVE_STATES, CLOSED_STATES, NEW_STATES } from "@/features/org/status";
import { formatDateTime } from "@/utils/format";
import { keyOf, requestTone } from "@/features/shared/status";

const FILTERS = [
  { id: "new", state: NEW_STATES, mine: false }, { id: "active", state: ACTIVE_STATES, mine: false },
  { id: "mine", state: undefined, mine: true }, { id: "closed", state: CLOSED_STATES, mine: false },
] as const;

export default function Requests() {
  const { t, locale } = useI18n();
  const { orgId } = useOrg();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("new");
  const f = FILTERS.find((x) => x.id === filter)!;
  const q = usePaged(["org-cases", filter], (cursor) => api.org.cases(orgId, { state: f.state, mine: f.mine, cursor }), true, 30_000);
  return (
    <PagedList query={q} emptyIcon="clipboard" emptyTitle={t("case.empty")}
      header={<View style={{ gap: 8, marginBottom: 8 }}><Notice tone="info">{t("org.ops.disclaimer")}</Notice><ChipRow>{FILTERS.map((x) => <Chip key={x.id} label={t(`cf.${x.id}`)} selected={filter === x.id} onPress={() => setFilter(x.id)} />)}</ChipRow></View>}
      renderItem={(c) => (
        <Card key={c.id}><Row icon="clipboard" title={c.notePreview ?? t("case.noNote")} subtitle={`${formatDateTime(c.createdAt, locale)}${c.assignedToMe ? ` · ${t("case.assignedToMe")}` : c.assigned ? ` · ${t("case.assigned")}` : ""}${c.wantsLocation ? ` · ${t("case.hasLocation")}` : ""}`}
          badge={<Badge tone={requestTone[c.state] ?? "neutral"} label={t(keyOf("reqState", c.state))} />} onPress={() => router.push({ pathname: "/(organization)/requests/[caseId]", params: { caseId: c.id } })} /></Card>
      )} />
  );
}
