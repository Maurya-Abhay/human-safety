import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import type { SharePrecision } from "@/api/contracts";
import { Badge, Button, Card, Loading, Notice, Row, Screen, Segmented, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useLocationShare } from "@/providers/LocationShareProvider";
import { ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { env } from "@/config/env";

const DURATIONS = [30, 60, 240, 720, 1440];

export default function StartShare() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const live = useLocationShare();

  const consents = useApiQuery(["consents"], () => api.privacy.consents());
  const contacts = useApiQuery(["contacts", "share"], () => api.contacts.list());

  const [purpose, setPurpose] = useState("");
  const [precision, setPrecision] = useState<SharePrecision>("approximate");
  const [minutes, setMinutes] = useState(60);
  const [picked, setPicked] = useState<string[]>([]);

  const grant = useApiMutation(
    () => api.privacy.record({ type: "location-sharing", version: env.consentVersion, granted: true }),
    { invalidate: [["consents"]] }
  );

  const create = useApiMutation(
    async () => {
      const perm = await ensureForegroundPermission();
      if (perm !== "granted") throw Object.assign(new Error("perm"), { perm });
      return api.location.create({
        purpose: purpose.trim(),
        recipientIds: picked,
        consentVersion: env.consentVersion,
        precision,
        expiresInMinutes: minutes,
      });
    },
    {
      invalidate: [["shares"], ["paged"]],
      silent: true,
      onSuccess: (r) => {
        live.attach(r.id);
        router.replace({ pathname: "/(user)/location/[id]", params: { id: r.id } });
      },
    }
  );

  if (consents.isPending || contacts.isPending) return <Screen><Loading /></Screen>;

  const consented = consents.data?.current["location-sharing"]?.granted === true;
  // Recipients are identified by USER id on the server; the contacts list does not return it yet (gap G-01).
  const eligible = (contacts.data?.items ?? []).filter((c) => c.state === "active" && c.consent && c.registeredUser);
  const usable = eligible.filter((c) => !!c.contactUserId);
  const errMsg = create.error
    ? (create.error as { perm?: string }).perm
      ? t((create.error as { perm: string }).perm === "blocked" ? "perm.location.blocked" : "perm.location.denied")
      : (create.error as Error).message
    : null;

  if (!consented) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.md }}>
          <Text variant="heading">{t("loc.consent.title")}</Text>
          <Card>
            <View style={{ gap: s.xs }}>
              <Text>{t("loc.consent.body")}</Text>
              <Text variant="small" color="muted">{t("loc.note.foreground")}</Text>
            </View>
          </Card>
          <Button title={t("loc.consent.agree")} loading={grant.isPending} onPress={() => grant.mutate(undefined)} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Button
          title={t("loc.start")}
          icon="mapPin"
          loading={create.isPending}
          disabled={purpose.trim().length < 2 || picked.length === 0}
          onPress={() => create.mutate(undefined)}
        />
      }
    >
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <TextField label={t("loc.purpose")} value={purpose} onChangeText={setPurpose} maxLength={200} />

        <View style={{ gap: s.xs }}>
          <Text variant="label">{t("loc.recipients")}</Text>
          {eligible.length === 0 ? (
            <Notice tone="warning">{t("loc.noRecipients")}</Notice>
          ) : (
            <Card>
              {eligible.map((c) => {
                const contactUserId = c.contactUserId ?? null;
                return (
                  <Row
                    key={c.id}
                    icon="heart"
                    title={c.name}
                    subtitle={contactUserId ? c.relationship : t("loc.recipientIdMissing")}
                    badge={
                      contactUserId && picked.includes(contactUserId) ? (
                        <Badge tone="success" label={t("common.selected")} />
                      ) : undefined
                    }
                    onPress={
                      contactUserId
                        ? () =>
                            setPicked((p) =>
                              p.includes(contactUserId) ? p.filter((x) => x !== contactUserId) : [...p, contactUserId]
                            )
                        : undefined
                    }
                  />
                );
              })}
            </Card>
          )}
          {eligible.length > 0 && usable.length === 0 ? (
            <Notice tone="danger" title={t("loc.gap.title")}>{t("loc.gap.body")}</Notice>
          ) : null}
        </View>

        <View style={{ gap: s.xs }}>
          <Text variant="label">{t("loc.precision")}</Text>
          <Segmented
            value={precision}
            onChange={setPrecision}
            options={[
              { value: "approximate", label: t("prec.approximate") },
              { value: "precise", label: t("prec.precise") },
            ]}
          />
          <Text variant="caption" color="muted">{t(`prec.${precision}.hint`)}</Text>
        </View>

        <View style={{ gap: s.xs }}>
          <Text variant="label">{t("loc.duration")}</Text>
          <Segmented
            value={String(minutes)}
            onChange={(v) => setMinutes(Number(v))}
            options={DURATIONS.map((m) => ({
              value: String(m),
              label: m < 60 ? `${m} ${t("unit.min")}` : `${m / 60} ${t("unit.hour")}`,
            }))}
          />
        </View>

        <Notice tone="info">{t("loc.start.note")}</Notice>
        {errMsg ? <Notice tone="danger">{errMsg}</Notice> : null}
      </View>
    </Screen>
  );
}