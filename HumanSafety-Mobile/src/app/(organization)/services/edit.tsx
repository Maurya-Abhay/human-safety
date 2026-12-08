import React, { useState } from "react";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Button, Card, Loading, Notice, Row, Screen, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useToast } from "@/providers/ToastProvider";
import { useOrg } from "@/features/org/useOrg";
import { ensureForegroundPermission, currentPoint } from "@/permissions/useForegroundTracker";
import { isE164 } from "@/utils/phone";
import type { OrgProfile } from "@/api/contracts";

export default function EditServices() {
  const { t } = useI18n();
  const { orgId, isAdmin } = useOrg();
  const q = useApiQuery(["org-profile"], () => api.org.profile(orgId), { enabled: isAdmin });
  if (!isAdmin) return <Screen><Notice tone="warning">{t("svc.adminOnly")}</Notice></Screen>;
  if (!q.data) return <Screen><Loading /></Screen>;
  return <EditServicesForm p={q.data} />;
}

function EditServicesForm({ p }: { p: OrgProfile }) {
  const { t } = useI18n();
  const toast = useToast();
  const { orgId } = useOrg();
  const [services, setServices] = useState<string[]>(p.services);
  const [draft, setDraft] = useState("");
  const [hours, setHours] = useState(p.operatingHours ?? "");
  const [phone, setPhone] = useState(p.phone ?? "");
  const [radius, setRadius] = useState(p.serviceRadiusKm ? String(p.serviceRadiusKm) : "");
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [permMsg, setPermMsg] = useState<string | null>(null);
  const save = useApiMutation(() => api.org.updateProfile(orgId, { services, ...(hours.trim() ? { operatingHours: hours.trim() } : {}), ...(phone.trim() ? { phone: phone.trim() } : {}), ...(radius ? { serviceRadiusKm: Number(radius) } : {}), ...(loc ? { location: loc } : {}) }), { invalidate: [["org-profile"]], onSuccess: () => { toast.show(t("common.saved"), "success"); router.back(); } });
  const useHere = async () => { setPermMsg(null); if ((await ensureForegroundPermission()) !== "granted") return setPermMsg(t("perm.location.denied")); const p = await currentPoint(); if (p) setLoc({ lat: p.lat, lng: p.lng }); };
  return (
    <Screen>
      <Card>
        <Text variant="title">{t("org.services")}</Text>
        {services.map((s) => <Row key={s} icon="check" title={s} right={<Button title={t("common.remove")} variant="text" onPress={() => setServices(services.filter((x) => x !== s))} />} />)}
        <TextField label={t("svc.add")} value={draft} onChangeText={setDraft} maxLength={80} />
        <Button title={t("common.add")} variant="secondary" disabled={draft.trim().length < 2 || services.length >= 30} onPress={() => { setServices([...services, draft.trim()]); setDraft(""); }} />
      </Card>
      <TextField label={t("svc.hours")} value={hours} onChangeText={setHours} maxLength={200} />
      <TextField label={t("svc.phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={phone && !isE164(phone) ? t("err.phone") : null} />
      <TextField label={t("svc.radiusField")} value={radius} onChangeText={(v) => setRadius(v.replace(/\D/g, "").slice(0, 3))} keyboardType="number-pad" />
      <Button title={loc ? t("svc.location.set") : t("svc.location.use")} variant="secondary" icon="mapPin" onPress={useHere} />
      {permMsg ? <Notice tone="warning">{permMsg}</Notice> : null}
      <Button title={t("common.save")} loading={save.isPending} disabled={(!!phone && !isE164(phone))} onPress={() => save.mutate(undefined)} />
    </Screen>
  );
}
