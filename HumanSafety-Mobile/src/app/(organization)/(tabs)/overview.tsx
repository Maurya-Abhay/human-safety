import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Card, ErrorState, Loading, Notice, Row, Screen, Section, Segmented, Stat, SwitchRow, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useOrg } from "@/features/org/useOrg";
import { ACTIVE_STATES, NEW_STATES, countLabel } from "@/features/org/status";
import { ensureForegroundPermission, useForegroundTracker } from "@/permissions/useForegroundTracker";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { keyOf, requestTone } from "@/features/shared/status";
import type { MemberAvailability } from "@/api/contracts";

export default function Overview() {
  const { t, locale } = useI18n();
  const { orgId, membership } = useOrg();
  const profile = useApiQuery(["org-profile"], () => api.org.profile(orgId));
  const fresh = useApiQuery(["org-cases", "new"], () => api.org.cases(orgId, { state: NEW_STATES, limit: 100 }), { refetchInterval: 30_000 });
  const active = useApiQuery(["org-cases", "active"], () => api.org.cases(orgId, { state: ACTIVE_STATES, limit: 100 }), { refetchInterval: 30_000 });
  const mine = useApiQuery(["org-cases", "mine"], () => api.org.cases(orgId, { mine: true, limit: 100 }), { refetchInterval: 30_000 });
  const [my, setMy] = useState<MemberAvailability | null>(null);
  const [permMsg, setPermMsg] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const setStatus = useApiMutation((a: MemberAvailability) => api.org.setMyStatus(orgId, a), { onSuccess: (_d, a) => { setMy(a); if (a === "offline") setTracking(false); } });
  const isAmbulance = profile.data?.orgType === "ambulance";
  const post = React.useCallback((p: Parameters<typeof api.org.postMyLocation>[1]) => api.org.postMyLocation(orgId, p), [orgId]);
  const tracker = useForegroundTracker(tracking && (my ?? membership?.availability) !== "offline", post);
  const toggleTrack = async (on: boolean) => {
    setPermMsg(null);
    if (!on) return setTracking(false);
    const p = await ensureForegroundPermission();
    if (p === "granted") setTracking(true); else setPermMsg(t(p === "blocked" ? "perm.location.blocked" : "perm.location.denied"));
  };

  if (profile.isPending) return <Screen><Loading /></Screen>;
  if (profile.isError) return <Screen><ErrorState message={describeError(profile.error, t)} onRetry={() => profile.refetch()} /></Screen>;
  const p = profile.data;
  const current = my ?? membership?.availability ?? "offline";
  const count = (q: typeof fresh) => (q.isPending ? "…" : countLabel(q.data?.items.length ?? 0, !!q.data?.nextCursor));
  return (
    <Screen>
      <View><Text variant="small" color="muted">{t(`orgType.${p.orgType}`)} · {t(`role.${p.myRole}`)}</Text><Text variant="heading">{p.name}</Text></View>
      <Notice tone="info">{t("org.ops.disclaimer")}</Notice>
      <View style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}>
        <Stat label={t("ov.new")} value={count(fresh)} tone={(fresh.data?.items.length ?? 0) > 0 ? "warning" : undefined} />
        <Stat label={t("ov.active")} value={count(active)} />
        <Stat label={t("ov.mine")} value={count(mine)} />
      </View>
      <Card>
        <Text variant="title">{t("ov.myStatus")}</Text>
        <Segmented<MemberAvailability> value={current} onChange={(a) => setStatus.mutate(a)} options={[{ value: "available", label: t("mem.available") }, { value: "busy", label: t("mem.busy") }, { value: "offline", label: t("mem.offline") }]} />
        <Text variant="caption" color="muted">{t("ov.myStatus.note")}</Text>
      </Card>
      <Card onPress={() => router.push("/(organization)/(tabs)/services")} accessibilityLabel={t("otab.services")}>
        <Row title={t("ov.orgAvailability")} subtitle={p.availability.updatedAt ? `${t("org.updated")}: ${formatDateTime(p.availability.updatedAt, locale)}` : t("org.updated.unknown")} icon="building" badge={<Badge tone={p.availability.state === "available" ? "success" : p.availability.state === "limited" ? "warning" : "danger"} label={t(`avail.${p.availability.state}`)} />} />
      </Card>
      {isAmbulance ? (
        <Card>
          <SwitchRow label={t("ov.unitPosition")} hint={t("ov.unitPosition.hint")} value={tracking && current !== "offline"} disabled={current === "offline"} onValueChange={toggleTrack} />
          {tracking ? <Text variant="small" color={tracker.status === "sending" ? "success" : "warning"}>{tracker.status === "sending" ? `${t("loc.status.sending")}${tracker.lastSentAt ? ` · ${formatDateTime(tracker.lastSentAt, locale)}` : ""}` : t(keyOf("trk", tracker.status))}</Text> : null}
          {permMsg ? <Notice tone="warning">{permMsg}</Notice> : null}
        </Card>
      ) : null}
      <Section title={t("ov.awaiting")} action={undefined}>
        {fresh.data?.items.length ? <Card>{fresh.data.items.slice(0, 5).map((c) => <Row key={c.id} icon="clipboard" title={c.notePreview ?? t("case.noNote")} subtitle={formatDateTime(c.createdAt, locale)} badge={<Badge tone={requestTone[c.state] ?? "neutral"} label={t(keyOf("reqState", c.state))} />} onPress={() => router.push({ pathname: "/(organization)/requests/[caseId]", params: { caseId: c.id } })} />)}</Card> : <Card><Text color="muted">{t("ov.awaiting.empty")}</Text></Card>}
      </Section>
    </Screen>
  );
}
