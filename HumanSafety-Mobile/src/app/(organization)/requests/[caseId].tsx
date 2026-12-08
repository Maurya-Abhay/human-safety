import React, { useState } from "react";
import { Linking } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import type { CaseAction } from "@/api/contracts";
import { Badge, Button, Card, ConfirmDialog, ErrorState, Loading, Notice, Row, Screen, Section, Segmented, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useOrg } from "@/features/org/useOrg";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { keyOf, requestTone } from "@/features/shared/status";

export default function CaseDetail() {
  const { t, locale } = useI18n();
  const params = useLocalSearchParams<{ caseId: string; organizationId?: string }>();
  const { orgId: activeOrg } = useOrg();
  const orgId = params.organizationId || activeOrg;
  const caseId = params.caseId;
  const q = useApiQuery(["org-case", caseId], () => api.org.caseDetail(orgId, caseId), { refetchInterval: 20_000 });
  const [action, setAction] = useState<CaseAction | null>(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  const [kind, setKind] = useState<"note" | "eta">("note");
  const [note, setNote] = useState("");
  const [visible, setVisible] = useState(false);
  const [eta, setEta] = useState("");
  const inv = [["org-case", caseId], ["org-cases"], ["paged"]];
  const run = useApiMutation((a: CaseAction) => api.org.caseAction(orgId, caseId, a.key, { ...(reason.trim() ? { reason: reason.trim() } : {}), ...(msg.trim() ? { messageToRequester: msg.trim() } : {}) }), { invalidate: inv, onSuccess: () => { setAction(null); setReason(""); setMsg(""); } });
  const post = useApiMutation(() => api.org.caseUpdate(orgId, caseId, kind === "note" ? { kind: "note", note: note.trim(), visibleToRequester: visible } : { kind: "eta", etaMinutes: Number(eta), ...(note.trim() ? { note: note.trim() } : {}) }), { invalidate: inv, onSuccess: () => { setNote(""); setEta(""); } });

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) return <Screen><ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} /></Screen>;
  const c = q.data;
  const med = c.medical && typeof c.medical === "object" ? (c.medical as Record<string, unknown>) : null;
  const list = (v: unknown) => (Array.isArray(v) ? v.join(", ") : v === undefined || v === null ? "" : String(v));
  const needsReason = action?.reason === "required";
  const canPost = c.assignedToMe && !["completed", "declined", "cancelled", "expired", "delivery-failed"].includes(c.state);
  const etaOk = Number.isInteger(Number(eta)) && Number(eta) > 0 && Number(eta) <= 600;
  return (
    <Screen>
      <Card>
        <Badge tone={requestTone[c.state] ?? "neutral"} label={t(keyOf("reqState", c.state))} />
        <Text variant="small" color="muted">{formatDateTime(c.createdAt, locale)}{c.assignedToMe ? ` · ${t("case.assignedToMe")}` : c.assignedTo ? ` · ${t("case.assignedTo", { name: c.assignedTo })}` : ""}</Text>
        {c.note ? <Text>{c.note}</Text> : <Text color="muted">{t("case.noNote")}</Text>}
      </Card>
      <Notice tone="warning">{c.disclaimer}</Notice>
      <Section title={t("case.requester")}>
        <Card>
          <Text color="muted" variant="caption">{t("case.sharedOnly")}</Text>
          {c.requester.name ? <Row icon="user" title={c.requester.name} /> : <Text color="muted">{t("case.notShared")}</Text>}
          {c.requester.phone ? <Row icon="phone" title={c.requester.phone} onPress={() => Linking.openURL(`tel:${c.requester.phone}`)} /> : null}
          {c.location ? <Row icon="mapPin" title={`${c.location.lat.toFixed(c.location.precision === "exact" ? 5 : 2)}, ${c.location.lng.toFixed(c.location.precision === "exact" ? 5 : 2)}`} subtitle={`${t(c.location.precision === "exact" ? "prec.precise" : "prec.approximate")}${c.location.capturedAt ? ` · ${formatDateTime(c.location.capturedAt, locale)}` : ""}${c.location.accuracy ? ` · ±${Math.round(c.location.accuracy)} m` : ""}`} onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${c.location!.lat},${c.location!.lng}`)} /> : null}
        </Card>
      </Section>
      {med ? <Section title={t("case.medical")}><Card>{["bloodGroup", "allergies", "conditions", "medications", "notes"].filter((k) => list(med[k])).map((k) => <Row key={k} title={t(`details.${k === "bloodGroup" ? "blood" : k === "medications" ? "meds" : k}` as never)} subtitle={list(med[k])} />)}</Card></Section> : null}

      {c.availableActions.length ? (
        <Section title={t("case.actions")}>{c.availableActions.map((a) => <Button key={a.key} title={a.label} variant={a.key === "decline" || a.key === "release" ? "secondary" : "primary"} onPress={() => setAction(a)} />)}</Section>
      ) : <Text color="muted">{t("case.noActions")}</Text>}

      {canPost ? (
        <Card>
          <Text variant="title">{t("case.postUpdate")}</Text>
          <Segmented value={kind} onChange={setKind} options={[{ value: "note", label: t("case.note") }, { value: "eta", label: t("case.eta") }]} />
          {kind === "eta" ? <TextField label={t("case.eta.minutes")} value={eta} onChangeText={(v) => setEta(v.replace(/\D/g, "").slice(0, 3))} keyboardType="number-pad" /> : null}
          <TextField label={kind === "note" ? t("case.note") : t("case.note.optional")} value={note} onChangeText={setNote} multiline maxLength={1000} />
          {kind === "note" ? <SwitchRow label={t("case.visibleToRequester")} value={visible} onValueChange={setVisible} /> : null}
          <Button title={t("common.send")} loading={post.isPending} disabled={kind === "note" ? note.trim().length < 1 : !etaOk} onPress={() => post.mutate(undefined)} />
        </Card>
      ) : null}

      <Section title={t("req.timeline")}>
        <Card>{c.updates.map((u) => <Row key={u.id} icon={u.kind === "eta" ? "clock" : "check"} title={u.kind === "status" && u.toState ? t(keyOf("reqState", u.toState)) : u.kind === "eta" ? `ETA ${u.etaMinutes} ${t("unit.min")}` : u.note ?? t("req.created")} subtitle={`${formatDateTime(u.at, locale)} · ${u.actorType}${u.kind === "note" ? ` · ${u.visibleToRequester ? t("case.visible") : t("case.internal")}` : ""}`} />)}</Card>
      </Section>

      <ConfirmDialog visible={!!action} title={action?.label ?? ""} message={t("case.confirm.body")} confirmLabel={action?.label ?? ""} loading={run.isPending} onCancel={() => setAction(null)} onConfirm={() => action && (!needsReason || reason.trim().length >= 3) && run.mutate(action)}>
        {action && action.reason !== "none" ? <TextField label={needsReason ? t("case.reason.required") : t("case.reason.optional")} value={reason} onChangeText={setReason} maxLength={500} error={needsReason && reason.trim().length < 3 ? t("case.reason.hint") : null} /> : null}
        {action && (action.key === "accept" || action.key === "decline") ? <TextField label={t("case.messageToRequester")} value={msg} onChangeText={setMsg} maxLength={500} /> : null}
      </ConfirmDialog>
    </Screen>
  );
}
