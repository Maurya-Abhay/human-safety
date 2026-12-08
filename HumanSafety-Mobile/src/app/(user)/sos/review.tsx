import React, { useRef, useState } from "react";
import { Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/instance";
import type { Coordinates, EmergencyCategory } from "@/api/contracts";
import { Badge, Button, Card, Notice, Row, Screen, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { fastLocation, sendSos } from "@/safety/sos";
import { describeError, isOutcomeUnknown } from "@/utils/errors-ui";
import { newIdempotencyKey } from "@/utils/ids";
import { env } from "@/config/env";

const CATEGORIES: EmergencyCategory[] = ["medical", "accident", "personal-safety", "family", "vehicle", "unsafe", "other"];

export default function SosReview() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ category: string }>();
  const category = (CATEGORIES.includes(params.category as EmergencyCategory) ? params.category : "other") as EmergencyCategory;

  const contacts = useApiQuery(["contacts", "sos"], () => api.contacts.list());
  const recipients = contacts.data?.items.filter((c) => c.state === "active" && c.consent) ?? [];

  const [note, setNote] = useState("");
  const [shareLocation, setShareLocation] = useState(true);
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unknown, setUnknown] = useState(false);

  // One key per intent: tapping twice or retrying after an uncertain failure can never create two alerts.
  const key = useRef(newIdempotencyKey("sos"));
  const frozenBody = useRef<{ note?: string; locationSnapshot?: Coordinates } | null>(null);

  const toggleLocation = async (on: boolean) => {
    if (!on) return setShareLocation(false);
    const perm = await ensureForegroundPermission();
    if (perm === "granted") setShareLocation(true);
    else setError(t(perm === "blocked" ? "perm.location.blocked" : "perm.location.denied"));
  };

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (!frozenBody.current) {
        const point = shareLocation ? await fastLocation() : null;
        frozenBody.current = {
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(point ? { locationSnapshot: point } : {}),
        };
      }
      const outcome = await sendSos({
        category,
        note: frozenBody.current.note,
        location: frozenBody.current.locationSnapshot,
        key: key.current,
      });
      if (outcome.status === "sent") {
        qc.invalidateQueries();
        router.replace({
          pathname: "/(user)/sos/[id]",
          params: {
            id: outcome.emergency.id,
            ...(outcome.emergency.voiceCallStatus ? { voiceCallStatus: outcome.emergency.voiceCallStatus } : {}),
          },
        });
        return;
      }
      if (outcome.status === "queued") {
        setQueued(true);
        return;
      }
      setError(outcome.message);
    } catch (e) {
      setUnknown(isOutcomeUnknown(e));
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={{ gap: s.sm }}>
          {queued ? <Notice tone="warning" title={t("cd.queued.title")}>{t("cd.queued.body")}</Notice> : null}
          {unknown ? <Notice tone="warning" title={t("sos.unknown.title")}>{t("sos.unknown.body")}</Notice> : null}
          <Button
            title={unknown ? t("sos.retrySame") : t("sos.send")}
            variant="destructive"
            icon="alertCircle"
            loading={busy}
            onPress={send}
          />
          <Button
            title={t("sos.callNumber", { n: env.emergencyNumber })}
            variant="secondary"
            icon="phone"
            onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
          />
        </View>
      }
    >
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Text variant="heading">{t(`cat.${category}`)}</Text>

        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="title">{t("sos.recipients")}</Text>
            {contacts.isPending ? (
              <Text color="muted">{t("common.loading")}</Text>
            ) : recipients.length === 0 ? (
              <Notice tone="warning">{t("sos.noRecipients")}</Notice>
            ) : (
              recipients.map((c) => (
                <Row
                  key={c.id}
                  icon="heart"
                  title={c.name}
                  subtitle={c.relationship}
                  badge={<Badge tone="success" label={t("contacts.state.active")} />}
                />
              ))
            )}
            <Text variant="caption" color="muted">{t("sos.recipients.note")}</Text>
          </View>
        </Card>

        <TextField
          label={t("sos.note")}
          value={note}
          onChangeText={setNote}
          multiline
          editable={!unknown}
          style={{ minHeight: 80, textAlignVertical: "top" }}
          maxLength={2000}
        />

        <Card>
          <SwitchRow
            label={t("sos.shareLocation")}
            hint={t("sos.shareLocation.hint")}
            value={shareLocation}
            disabled={unknown}
            onValueChange={toggleLocation}
          />
        </Card>

        <Notice tone="info">{t("sos.notice")}</Notice>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </View>
    </Screen>
  );
}