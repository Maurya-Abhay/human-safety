import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import type { FamilyMemberDto } from "@/api/contracts";
import { Badge, Button, Card, ConfirmDialog, ErrorState, Loading, Notice, Row, Screen, Section, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

type Dialog =
  | { kind: "remove" | "role" | "transfer"; member: FamilyMemberDto }
  | { kind: "leave" }
  | { kind: "revoke"; id: string }
  | null;

export default function FamilyDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();

  const fam = useApiQuery(["family", id], () => api.families.get(id));
  const members = useApiQuery(["family", id, "members"], () => api.families.members(id));
  const alertPreferences = useApiQuery(["family", id, "alert-preferences"], () => api.families.alertPreferences(id));
  const consents = useApiQuery(["consents"], () => api.privacy.consents());

  const manager = fam.data && (fam.data.myRole === "owner" || fam.data.myRole === "admin");
  const invites = useApiQuery(["family", id, "invites"], () => api.families.invitations(id), { enabled: !!manager });

  const [dialog, setDialog] = useState<Dialog>(null);
  const [password, setPassword] = useState("");
  const done = () => {
    setDialog(null);
    setPassword("");
  };

  const inv = [["family", id], ["families"]];
  const remove = useApiMutation((m: string) => api.families.removeMember(id, m), { invalidate: inv, onSuccess: done });
  const role = useApiMutation((v: { m: string; role: "admin" | "member" }) => api.families.setRole(id, v.m, v.role), { invalidate: inv, onSuccess: done });
  const leave = useApiMutation(() => api.families.leave(id), { invalidate: inv, onSuccess: () => { done(); router.back(); } });
  const revoke = useApiMutation((i: string) => api.families.revokeInvite(id, i), { invalidate: inv, onSuccess: done });
  const transfer = useApiMutation((v: { m: string; password: string }) => api.families.transfer(id, { memberId: v.m, password: v.password }), { invalidate: inv, onSuccess: done });
  const saveAlertPreferences = useApiMutation((value: { sos?: boolean; checkIns?: boolean }) => api.families.setAlertPreferences(id, value), { invalidate: [["family", id, "alert-preferences"]] });

  if (fam.isPending) return <Screen><Loading /></Screen>;
  if (fam.isError) return <Screen><ErrorState message={describeError(fam.error, t)} onRetry={() => fam.refetch()} /></Screen>;

  const f = fam.data;
  const isOwner = f.isOwner;
  const alertsGranted = consents.data?.current["family-emergency-alerts"]?.granted === true;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{f.name}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone="info" label={t(`role.${f.myRole}`)} />
            </View>
            <Text variant="caption" color="muted">{t("family.noAutoShare.long")}</Text>
          </View>
        </Card>

        <View style={{ gap: s.sm }}>
          <Button title={t("family.location.title")} icon="mapPin" variant="secondary" onPress={() => router.push({ pathname: "/(user)/family/[id]/location", params: { id } })} />
          <Button title={t("family.safePlaces.title")} icon="mapPin" variant="secondary" onPress={() => router.push({ pathname: "/(user)/family/[id]/safe-places", params: { id } })} />
          <Button title={t("family.journeys.title")} icon="mapPin" variant="secondary" onPress={() => router.push({ pathname: "/(user)/family/[id]/journeys", params: { id } })} />
          {manager ? <Button title={t("famlink.open")} icon="share" variant="secondary" onPress={() => router.push({ pathname: "/(user)/family/invite-link", params: { familyId: id } })} /> : null}
        </View>

        <Section
          title={t("family.members")}
          action={manager ? <Button title={t("family.invite")} variant="text" onPress={() => router.push({ pathname: "/(user)/family/invite", params: { familyId: id } })} /> : undefined}
        >
          {members.isPending ? (
            <Loading />
          ) : (
            <Card>
              {(members.data?.items ?? []).map((m) => (
                <Row
                  key={m.id}
                  icon="user"
                  title={m.isMe ? `${m.displayName} (${t("family.you")})` : m.displayName}
                  subtitle={`${t(`role.${m.role}`)} · ${formatDateTime(m.joinedAt, locale)}`}
                  right={!m.isMe && m.role !== "owner" && manager ? <Button title={t("common.manage")} variant="text" onPress={() => setDialog({ kind: "remove", member: m })} /> : undefined}
                />
              ))}
            </Card>
          )}
        </Section>

        {manager && invites.data?.items.length ? (
          <Section title={t("family.pending")}>
            <Card>
              {invites.data.items.map((i) => (
                <Row
                  key={i.id}
                  icon="mail"
                  title={t(`role.${i.role}`)}
                  subtitle={`${t(`inviteState.${i.state}`)} · ${formatDateTime(i.expiresAt, locale)}`}
                  right={i.state === "pending" ? <Button title={t("family.revoke")} variant="text" onPress={() => setDialog({ kind: "revoke", id: i.id })} /> : undefined}
                />
              ))}
            </Card>
          </Section>
        ) : null}

        <Section title={t("family.alerts.title")}>
          {alertPreferences.isPending || consents.isPending ? (
            <Loading />
          ) : alertPreferences.isError || consents.isError ? (
            <Notice tone="danger">{t("family.location.loadFailed")}</Notice>
          ) : (
            <Card>
              <View style={{ gap: s.sm }}>
                <Notice tone="info">{t("family.alerts.note")}</Notice>
                {!alertsGranted ? <Button title={t("family.alerts.consent")} variant="secondary" onPress={() => router.push("/(user)/settings/privacy")} /> : null}
                <SwitchRow
                  label={t("family.alerts.sos")}
                  value={alertPreferences.data.sos}
                  disabled={!alertsGranted || saveAlertPreferences.isPending}
                  onValueChange={(sos) => saveAlertPreferences.mutate({ sos })}
                />
                <SwitchRow
                  label={t("family.alerts.checkIns")}
                  value={alertPreferences.data.checkIns}
                  disabled={!alertsGranted || saveAlertPreferences.isPending}
                  onValueChange={(checkIns) => saveAlertPreferences.mutate({ checkIns })}
                />
              </View>
            </Card>
          )}
        </Section>

        {!isOwner ? <Button title={t("family.leave")} variant="secondary" onPress={() => setDialog({ kind: "leave" })} /> : null}
      </View>

      {/* Member management. The server re-checks every permission; these options only reflect the current role. */}
      <ConfirmDialog
        visible={dialog?.kind === "remove"}
        title={dialog?.kind === "remove" ? dialog.member.displayName : ""}
        message={t("family.manage.body")}
        confirmLabel={t("family.remove")}
        destructive
        loading={remove.isPending}
        onCancel={done}
        onConfirm={() => dialog?.kind === "remove" && remove.mutate(dialog.member.id)}
      >
        {dialog?.kind === "remove" && isOwner ? (
          <View style={{ gap: s.sm }}>
            <Button
              title={dialog.member.role === "admin" ? t("family.makeMember") : t("family.makeAdmin")}
              variant="secondary"
              loading={role.isPending}
              onPress={() => role.mutate({ m: dialog.member.id, role: dialog.member.role === "admin" ? "member" : "admin" })}
            />
            <Button title={t("family.transfer")} variant="secondary" onPress={() => setDialog({ kind: "transfer", member: dialog.member })} />
          </View>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        visible={dialog?.kind === "transfer"}
        title={t("family.transfer")}
        message={t("family.transfer.body")}
        confirmLabel={t("family.transfer")}
        destructive
        loading={transfer.isPending}
        onCancel={done}
        onConfirm={() => dialog?.kind === "transfer" && password && transfer.mutate({ m: dialog.member.id, password })}
      >
        <TextField label={t("field.password")} value={password} onChangeText={setPassword} secure />
      </ConfirmDialog>

      <ConfirmDialog visible={dialog?.kind === "leave"} title={t("family.leave")} message={t("family.leave.body")} confirmLabel={t("family.leave")} destructive loading={leave.isPending} onCancel={done} onConfirm={() => leave.mutate(undefined)} />
      <ConfirmDialog visible={dialog?.kind === "revoke"} title={t("family.revoke")} confirmLabel={t("family.revoke")} destructive loading={revoke.isPending} onCancel={done} onConfirm={() => dialog?.kind === "revoke" && revoke.mutate(dialog.id)} />
    </Screen>
  );
}