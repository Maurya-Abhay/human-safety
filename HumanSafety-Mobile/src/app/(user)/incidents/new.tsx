import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, Segmented, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

const CATEGORIES = ["harassment", "theft", "unsafe-area", "accident", "other"] as const;

export default function NewIncident() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("other");
  const [description, setDescription] = useState("");
  const [ok, setOk] = useState(false);

  const m = useApiMutation(
    () => api.incidents.create({ category, description: description.trim() }),
    {
      invalidate: [["incidents"], ["paged"]],
      onSuccess: (r) => router.replace({ pathname: "/(user)/incidents/[id]", params: { id: r.id } }),
    }
  );

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="warning">{t("inc.notEmergency")}</Notice>

        <View style={{ gap: s.xs }}>
          <Text variant="label">{t("inc.category")}</Text>
          <Segmented
            value={category}
            onChange={setCategory}
            options={CATEGORIES.map((c) => ({ value: c, label: t(`incCat.${c}`) }))}
          />
        </View>

        <TextField
          label={t("inc.description")}
          value={description}
          onChangeText={setDescription}
          multiline
          style={{ minHeight: 140, textAlignVertical: "top" }}
          maxLength={10000}
          hint={t("inc.description.hint")}
        />

        <SwitchRow label={t("inc.declaration")} value={ok} onValueChange={setOk} />

        <Button
          title={t("inc.submit")}
          loading={m.isPending}
          disabled={description.trim().length < 10 || !ok}
          onPress={() => m.mutate(undefined)}
        />
      </View>
    </Screen>
  );
}