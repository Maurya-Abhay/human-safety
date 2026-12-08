import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, Notice, Row, Screen, Section, Segmented, Text, TextField } from "@/components/ui";
import { DateTimeField } from "@/components/forms/DateTimeField";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

const GRACES = [5, 15, 30, 60];

export default function NewCheckIn() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [title, setTitle] = useState("");
  const [due, setDue] = useState(() => new Date(Date.now() + 60 * 60_000));
  const [grace, setGrace] = useState(15);
  const [familyId, setFamilyId] = useState("");
  const [familyRecipientIds, setFamilyRecipientIds] = useState<string[]>([]);

  const families = useApiQuery(["families"], () => api.families.list());
  const members = useApiQuery(["family", familyId, "members"], () => api.families.members(familyId), { enabled: !!familyId });
  const consents = useApiQuery(["consents"], () => api.privacy.consents());

  const familyConsent = consents.data?.current["family-emergency-alerts"]?.granted === true;
  const eligible = (members.data?.items ?? []).filter((member) => !member.isMe && member.familyAlertPreferences.checkIns);

  const m = useApiMutation(
    () =>
      api.checkIns.create({
        title: title.trim(),
        dueAt: due.toISOString(),
        graceMinutes: grace,
        ...(familyRecipientIds.length > 0 && familyId ? { familyId, familyRecipientIds } : {}),
      }),
    { invalidate: [["checkins"], ["paged"]], onSuccess: () => router.back() }
  );

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <TextField label={t("chk.title.field")} value={title} onChangeText={setTitle} maxLength={150} />
        <DateTimeField label={t("chk.due")} value={due} onChange={setDue} minimumDate={new Date()} />

        <View style={{ gap: s.xs }}>
          <Text variant="label">{t("chk.grace")}</Text>
          <Segmented
            value={String(grace)}
            onChange={(v) => setGrace(Number(v))}
            options={GRACES.map((g) => ({ value: String(g), label: `${g} ${t("unit.min")}` }))}
          />
        </View>

        <Notice tone="info">{t("chk.new.note")}</Notice>

        {families.data?.items.length ? (
          <Section title={t("chk.family.title")}>
            <View style={{ gap: s.sm }}>
              <Text variant="caption" color="muted">{t("chk.family.note")}</Text>
              <Segmented
                value={familyId}
                onChange={(value) => {
                  setFamilyId(value);
                  setFamilyRecipientIds([]);
                }}
                options={[
                  { value: "", label: t("chk.family.none") },
                  ...families.data.items.map((family) => ({ value: family.id, label: family.name })),
                ]}
              />

              {familyId ? (
                !familyConsent ? (
                  <View style={{ gap: s.sm }}>
                    <Notice tone="warning">{t("chk.family.consent")}</Notice>
                    <Button title={t("family.alerts.consent")} variant="secondary" onPress={() => router.push("/(user)/settings/privacy")} />
                  </View>
                ) : members.isPending ? null : members.isError ? (
                  <Notice tone="danger">{t("family.location.loadFailed")}</Notice>
                ) : eligible.length ? (
                  <Card>
                    {eligible.map((member) => (
                      <Row
                        key={member.userId}
                        icon="user"
                        title={member.displayName}
                        subtitle={t("family.alerts.checkIns")}
                        badge={
                          familyRecipientIds.includes(member.userId) ? (
                            <Badge tone="success" label={t("common.selected")} />
                          ) : undefined
                        }
                        onPress={() =>
                          setFamilyRecipientIds((current) =>
                            current.includes(member.userId) ? current.filter((value) => value !== member.userId) : [...current, member.userId]
                          )
                        }
                      />
                    ))}
                  </Card>
                ) : (
                  <Text color="muted">{t("chk.family.noRecipients")}</Text>
                )
              ) : null}
            </View>
          </Section>
        ) : null}

        <Button
          title={t("chk.new")}
          loading={m.isPending}
          disabled={title.trim().length < 2 || (familyRecipientIds.length > 0 && !familyConsent)}
          onPress={() => m.mutate(undefined)}
        />
      </View>
    </Screen>
  );
}