import React, { useState } from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import type { EmergencyDetails } from "@/api/contracts";
import { Button, Card, Chip, ChipRow, ConfirmDialog, Loading, Notice, Screen, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { env } from "@/config/env";

const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"];
const split = (str: string) => str.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 20);

export default function EmergencyDetailsScreen() {
  const q = useApiQuery(["emergency-details"], () => api.profile.emergencyDetails());
  if (!q.data) return <Screen><Loading /></Screen>;
  return <DetailsForm initial={q.data} />;
}

function DetailsForm({ initial }: { initial: EmergencyDetails }) {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const [blood, setBlood] = useState(initial.bloodGroup);
  const [allergies, setAllergies] = useState(initial.allergies.join(", "));
  const [conditions, setConditions] = useState(initial.conditions.join(", "));
  const [meds, setMeds] = useState(initial.medications.join(", "));
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [share, setShare] = useState(initial.shareWithOrganizations);
  const [confirmDel, setConfirmDel] = useState(false);

  const save = useApiMutation(async () => {
    // Sharing medical details needs explicit, recorded consent first (separate from saving them).
    if (share) {
      await api.privacy.record({ type: "medical-details-sharing", version: env.consentVersion, granted: true });
    }
    return api.profile.saveEmergencyDetails({
      bloodGroup: blood,
      allergies: split(allergies),
      conditions: split(conditions),
      medications: split(meds),
      notes: notes.trim() || undefined,
      shareWithOrganizations: share,
    });
  }, {
    invalidate: [["emergency-details"], ["consents"]],
    onSuccess: () => toast.show(t("common.saved"), "success"),
  });

  const del = useApiMutation(() => api.profile.deleteEmergencyDetails(), {
    invalidate: [["emergency-details"]],
    onSuccess: () => setConfirmDel(false),
  });

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("details.note")}</Notice>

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

        <TextField label={t("details.allergies")} value={allergies} onChangeText={setAllergies} hint={t("details.commaHint")} />
        <TextField label={t("details.conditions")} value={conditions} onChangeText={setConditions} hint={t("details.commaHint")} />
        <TextField label={t("details.meds")} value={meds} onChangeText={setMeds} hint={t("details.commaHint")} />
        <TextField
          label={t("details.notes")}
          value={notes}
          onChangeText={setNotes}
          multiline
          maxLength={1000}
          style={{ minHeight: 70, textAlignVertical: "top" }}
        />

        <Card>
          <SwitchRow label={t("details.share")} hint={t("details.share.hint")} value={share} onValueChange={setShare} />
        </Card>

        <Button title={t("common.save")} loading={save.isPending} onPress={() => save.mutate(undefined)} />
        <Button title={t("details.delete")} variant="text" onPress={() => setConfirmDel(true)} />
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