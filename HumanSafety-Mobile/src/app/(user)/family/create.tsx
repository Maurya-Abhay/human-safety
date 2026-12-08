import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, TextField } from "@/components/ui";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

export default function CreateFamily() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const [name, setName] = useState("");

  const m = useApiMutation((n: string) => api.families.create(n), {
    invalidate: [["families"]],
    onSuccess: (r) => router.replace({ pathname: "/(user)/family/[id]", params: { id: r.id } }),
  });

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <TextField label={t("family.name")} value={name} onChangeText={setName} maxLength={100} />
        <Notice tone="info">{t("family.noAutoShare.long")}</Notice>
      </View>
      <View style={{ marginTop: s.xl }}>
        <Button title={t("family.create")} loading={m.isPending} disabled={name.trim().length < 2} onPress={() => m.mutate(name.trim())} />
      </View>
    </Screen>
  );
}