import React, { useState } from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import type { EmergencyDetails } from "@/api/contracts";
import {
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  ConfirmDialog,
  ErrorState,
  Loading,
  Notice,
  Screen,
  SwitchRow,
  Text,
  TextField,
} from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { describeError } from "@/utils/errors-ui";
import { env } from "@/config/env";

const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"];
const split = (str: string) =>
  str
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);

const hasExistingDetails = (data: EmergencyDetails) =>
  (Boolean(data.bloodGroup) && data.bloodGroup !== "unknown") ||
  (data.allergies?.length ?? 0) > 0 ||
  (data.conditions?.length ?? 0) > 0 ||
  (data.medications?.length ?? 0) > 0 ||
  Boolean(data.notes?.trim());

export default function EmergencyDetailsScreen() {
  const q = useApiQuery(["emergency-details"], () => api.profile.emergencyDetails());
  const { t } = useI18n();

  if (!q.data && q.isError) {
    return (
      <Screen>
        <ErrorState message={describeError(q.error, t)} onRetry={() => void q.refetch()} />
      </Screen>
    );
  }
  if (!q.data) return <Screen><Loading /></Screen>;

  return <DetailsContent key={JSON.stringify(q.data)} initial={q.data} />;
}

function DetailRow({ label, items, emptyText }: { label: string; items: string[]; emptyText: string }) {
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  return (
    <View style={{ gap: s.xs }}>
      <Text variant="small" color="muted">{label}</Text>
      {items.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: s.xs }}>
          {items.map((item, idx) => (
            <Badge key={`${item}-${idx}`} tone="neutral" label={item} />
          ))}
        </View>
      ) : (
        <Text variant="body" color="muted">{emptyText}</Text>
      )}
    </View>
  );
}

function DetailsContent({ initial }: { initial: EmergencyDetails }) {
  const { t } = useI18n();
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const alreadyHasData = hasExistingDetails(initial);
  const [editing, setEditing] = useState(!alreadyHasData);

  const [blood, setBlood] = useState(initial.bloodGroup || "unknown");
  const [allergies, setAllergies] = useState((initial.allergies ?? []).join(", "));
  const [conditions, setConditions] = useState((initial.conditions ?? []).join(", "));
  const [meds, setMeds] = useState((initial.medications ?? []).join(", "));
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [share, setShare] = useState(Boolean(initial.shareWithOrganizations));
  const [confirmDel, setConfirmDel] = useState(false);

  const resetForm = () => {
    setBlood(initial.bloodGroup || "unknown");
    setAllergies((initial.allergies ?? []).join(", "));
    setConditions((initial.conditions ?? []).join(", "));
    setMeds((initial.medications ?? []).join(", "));
    setNotes(initial.notes ?? "");
    setShare(Boolean(initial.shareWithOrganizations));
  };

  const save = useApiMutation(
    async () => {
      if (share) {
        await api.privacy.record({
          type: "medical-details-sharing",
          version: env.consentVersion,
          granted: true,
        });
      }
      return api.profile.saveEmergencyDetails({
        bloodGroup: blood,
        allergies: split(allergies),
        conditions: split(conditions),
        medications: split(meds),
        notes: notes.trim() || undefined,
        shareWithOrganizations: share,
      });
    },
    {
      invalidate: [["emergency-details"], ["consents"]],
      onSuccess: () => {
        toast.show(t("common.saved"), "success");
        setEditing(false);
      },
    }
  );

  const del = useApiMutation(() => api.profile.deleteEmergencyDetails(), {
    invalidate: [["emergency-details"]],
    onSuccess: () => {
      setConfirmDel(false);
      toast.show(t("common.deleted"), "success");
    },
  });

  // VIEW MODE (Compact Summary)
  if (!editing && alreadyHasData) {
    const savedAllergies = initial.allergies ?? [];
    const savedConditions = initial.conditions ?? [];
    const savedMeds = initial.medications ?? [];
    const savedBlood =
      !initial.bloodGroup || initial.bloodGroup === "unknown"
        ? t("details.unknown")
        : initial.bloodGroup;

    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.md }}>
          <Notice tone="info">{t("details.note")}</Notice>

          <Card>
            <View style={{ gap: s.md }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingBottom: s.sm,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                }}
              >
                <Text variant="small" color="muted">{t("details.blood")}</Text>
                <Badge
                  tone={initial.bloodGroup && initial.bloodGroup !== "unknown" ? "danger" : "neutral"}
                  label={savedBlood}
                />
              </View>

              <DetailRow label={t("details.allergies")} items={savedAllergies} emptyText="—" />
              <DetailRow label={t("details.conditions")} items={savedConditions} emptyText="—" />
              <DetailRow label={t("details.meds")} items={savedMeds} emptyText="—" />

              {initial.notes?.trim() ? (
                <View style={{ gap: s.xxs ?? 2 }}>
                  <Text variant="small" color="muted">{t("details.notes")}</Text>
                  <Text variant="body">{initial.notes.trim()}</Text>
                </View>
              ) : null}

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: s.sm,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                }}
              >
                <Text variant="small" color="muted" style={{ flex: 1 }}>
                  {t("details.share")}
                </Text>
                <Badge
                  tone={initial.shareWithOrganizations ? "success" : "neutral"}
                  label={initial.shareWithOrganizations ? t("common.on") : t("common.off")}
                />
              </View>
            </View>
          </Card>

          <Button
            title={t("common.edit")}
            icon="edit"
            variant="secondary"
            onPress={() => setEditing(true)}
          />
        </View>
      </Screen>
    );
  }

  // ADD / UPDATE MODE
  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("details.note")}</Notice>

        <Card>
          <View style={{ gap: s.md }}>
            <View style={{ gap: s.xs }}>
              <Text variant="label">{t("details.blood")}</Text>
              <ChipRow>
                {GROUPS.map((g) => (
                  <Chip
                    key={g}
                    label={g === "unknown" ? t("details.unknown") : g}
                    selected={blood === g}
                    onPress={() => setBlood(g)}
                  />
                ))}
              </ChipRow>
            </View>

            <TextField
              label={t("details.allergies")}
              value={allergies}
              onChangeText={setAllergies}
              hint={t("details.commaHint")}
            />
            <TextField
              label={t("details.conditions")}
              value={conditions}
              onChangeText={setConditions}
              hint={t("details.commaHint")}
            />
            <TextField
              label={t("details.meds")}
              value={meds}
              onChangeText={setMeds}
              hint={t("details.commaHint")}
            />
            <TextField
              label={t("details.notes")}
              value={notes}
              onChangeText={setNotes}
              multiline
              maxLength={1000}
              style={{ minHeight: 72, textAlignVertical: "top" }}
            />
          </View>
        </Card>

        <Card>
          <SwitchRow
            label={t("details.share")}
            hint={t("details.share.hint")}
            value={share}
            onValueChange={setShare}
          />
        </Card>

        <View style={{ flexDirection: "row", gap: s.sm }}>
          {alreadyHasData ? (
            <Button
              title={t("common.cancel")}
              variant="text"
              disabled={save.isPending}
              onPress={() => {
                resetForm();
                setEditing(false);
              }}
              style={{ flex: 1 }}
            />
          ) : null}
          <Button
            title={t("common.save")}
            loading={save.isPending}
            onPress={() => save.mutate(undefined)}
            style={{ flex: 1 }}
          />
        </View>

        {alreadyHasData ? (
          <Button
            title={t("details.delete")}
            variant="text"
            disabled={save.isPending || del.isPending}
            onPress={() => setConfirmDel(true)}
          />
        ) : null}
      </View>

      <ConfirmDialog
        visible={confirmDel}
        title={t("details.delete")}
        message={t("details.delete.body")}
        confirmLabel={t("common.delete")}
        destructive
        loading={del.isPending}
        onCancel={() => setConfirmDel(false)}
        onConfirm={() => del.mutate(undefined)}
      />
    </Screen>
  );
}