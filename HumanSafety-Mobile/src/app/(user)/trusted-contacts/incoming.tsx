import React, { useState } from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import { Button, Card, EmptyState, Loading, Notice, Screen, Section, SwitchRow, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

export default function IncomingContacts() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const invited = useApiQuery(["contacts-incoming", "invited"], () => api.contacts.incoming("invited"));
  const active = useApiQuery(["contacts-incoming", "active"], () => api.contacts.incoming("active"));
  const inv = [["contacts-incoming"], ["contacts"]];

  const [voiceConsent, setVoiceConsent] = useState<Record<string, boolean>>({});

  const accept = useApiMutation(
    (v: { id: string; voiceConsent: boolean }) => api.contacts.accept(v.id, v.voiceConsent),
    { invalidate: inv }
  );
  const decline = useApiMutation((id: string) => api.contacts.decline(id), { invalidate: inv });
  const leave = useApiMutation((id: string) => api.contacts.leave(id), { invalidate: inv });
  const changeVoiceConsent = useApiMutation(
    (v: { id: string; voiceConsent: boolean }) => api.contacts.setVoiceConsent(v.id, v.voiceConsent),
    { invalidate: inv }
  );

  if (invited.isPending) return <Screen><Loading /></Screen>;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Section title={t("contacts.requests")}>
          {invited.data?.items.length ? (
            <View style={{ gap: s.sm }}>
              {invited.data.items.map((i) => (
                <Card key={i.id}>
                  <View style={{ gap: s.sm }}>
                    <Text variant="title">{i.ownerName}</Text>
                    <Text variant="small" color="muted">{i.relationship}</Text>
                    <Notice tone="info">{t("contacts.accept.body", { name: i.ownerName })}</Notice>
                    <SwitchRow
                      label={t("contacts.voiceConsent")}
                      hint={t("contacts.voiceConsent.hint")}
                      value={voiceConsent[i.id] ?? false}
                      onValueChange={(value) => setVoiceConsent((current) => ({ ...current, [i.id]: value }))}
                    />
                    <Button
                      title={t("contacts.accept")}
                      loading={accept.isPending}
                      onPress={() => accept.mutate({ id: i.id, voiceConsent: voiceConsent[i.id] ?? false })}
                    />
                    <Button
                      title={t("common.decline")}
                      variant="secondary"
                      loading={decline.isPending}
                      onPress={() => decline.mutate(i.id)}
                    />
                  </View>
                </Card>
              ))}
            </View>
          ) : (
            <EmptyState icon="heart" title={t("contacts.requests.empty")} />
          )}
        </Section>

        <Section title={t("contacts.iAmContactFor")}>
          <View style={{ gap: s.sm }}>
            {active.data?.items.map((i) => (
              <Card key={i.id}>
                <View style={{ gap: s.sm }}>
                  <Text variant="bodyStrong">{i.ownerName}</Text>
                  <SwitchRow
                    label={t("contacts.voiceConsent")}
                    hint={t("contacts.voiceConsent.hint")}
                    value={i.voiceConsent}
                    disabled={changeVoiceConsent.isPending}
                    onValueChange={(value) => changeVoiceConsent.mutate({ id: i.id, voiceConsent: value })}
                  />
                  <Button title={t("contacts.leave")} variant="text" loading={leave.isPending} onPress={() => leave.mutate(i.id)} />
                </View>
              </Card>
            ))}
          </View>
        </Section>

        <Notice tone="warning">{t("contacts.noAckGap")}</Notice>
      </View>
    </Screen>
  );
}