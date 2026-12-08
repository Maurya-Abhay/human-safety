import React, { useState } from "react";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Button, Card, ErrorState, Loading, Notice, Row, Screen, Section, Segmented, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useToast } from "@/providers/ToastProvider";
import { useOrg } from "@/features/org/useOrg";
import { describeError } from "@/utils/errors-ui";
import type { AvailabilityInput, OrgProfile, OrgType } from "@/api/contracts";

type CapKey = "beds" | "icuBeds" | "emergencyBays" | "ambulancesAvailable" | "officersOnDuty";
const CAPS: Partial<Record<OrgType, CapKey[]>> = { hospital: ["beds", "icuBeds", "emergencyBays"], ambulance: ["ambulancesAvailable"], police: ["officersOnDuty"] };

export default function Services() {
  const { t } = useI18n();
  const { orgId } = useOrg();
  const q = useApiQuery(["org-profile"], () => api.org.profile(orgId));
  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) return <Screen><ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} /></Screen>;
  return <ServicesForm p={q.data} />;
}

function ServicesForm({ p }: { p: OrgProfile }) {
  const { t } = useI18n();
  const toast = useToast();
  const { orgId, isAdmin } = useOrg();
  const [state, setState] = useState<AvailabilityInput["state"]>(p.availability.state === "unknown" ? "available" : (p.availability.state as AvailabilityInput["state"]));
  const [note, setNote] = useState(p.availability.note ?? "");
  const [caps, setCaps] = useState<Partial<Record<CapKey, string>>>(Object.fromEntries(Object.entries(p.capacity).map(([k, v]) => [k, String(v)])));
  const save = useApiMutation(() => api.org.setAvailability(orgId, { state, ...(note.trim() ? { note: note.trim() } : {}), capacity: Object.fromEntries(Object.entries(caps).filter(([, v]) => v !== "" && v !== undefined).map(([k, v]) => [k, Number(v)])) }), { invalidate: [["org-profile"]], onSuccess: () => toast.show(t("common.saved"), "success") });
  const capKeys = CAPS[p.orgType] ?? [];
  return (
    <Screen>
      <Section title={t("svc.availability")}>
        <Notice tone="info">{t("svc.availability.note")}</Notice>
        <Segmented value={state} onChange={setState} options={[{ value: "available", label: t("avail.available") }, { value: "limited", label: t("avail.limited") }, { value: "unavailable", label: t("avail.unavailable") }]} />
        {capKeys.map((k) => <TextField key={k} label={t(`cap.${k}`)} value={caps[k] ?? ""} onChangeText={(v) => setCaps({ ...caps, [k]: v.replace(/\D/g, "").slice(0, 5) })} keyboardType="number-pad" />)}
        <TextField label={t("svc.note")} value={note} onChangeText={setNote} maxLength={300} />
        <Button title={t("svc.publish")} loading={save.isPending} onPress={() => save.mutate(undefined)} />
      </Section>
      <Section title={t("org.services")} action={isAdmin ? <Button title={t("common.edit")} variant="text" onPress={() => router.push("/(organization)/services/edit")} /> : undefined}>
        <Card>{p.services.length ? p.services.map((s) => <Row key={s} icon="check" title={s} />) : <Text color="muted">{t("svc.none")}</Text>}
          {p.operatingHours ? <Row icon="clock" title={p.operatingHours} /> : null}
          {p.serviceRadiusKm ? <Row icon="mapPin" title={t("svc.radius", { n: p.serviceRadiusKm })} /> : null}</Card>
        {!isAdmin ? <Text variant="caption" color="muted">{t("svc.adminOnly")}</Text> : null}
        {!p.hasLocation ? <Notice tone="warning">{t("svc.noLocation")}</Notice> : null}
      </Section>
    </Screen>
  );
}
