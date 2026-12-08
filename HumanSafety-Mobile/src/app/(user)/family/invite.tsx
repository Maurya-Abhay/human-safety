import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, Segmented, Text } from "@/components/ui";
import { PhoneField } from "@/components/forms/PhoneField";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useToast } from "@/providers/ToastProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { buildE164, isE164 } from "@/utils/phone";

export default function InviteMember() {
  const { t } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { familyId = "" } = useLocalSearchParams<{ familyId: string }>();

  const [cc, setCc] = useState("+91");
  const [number, setNumber] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const phone = buildE164(cc, number);

  const m = useApiMutation(() => api.families.invite(familyId, { phone, role }), {
    invalidate: [["family", familyId]],
    onSuccess: () => {
      toast.show(t("family.invited"), "success");
      router.back();
    },
  });

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <PhoneField countryCode={cc} onCountryCode={setCc} number={number} onNumber={setNumber} />
        <View style={{ gap: s.sm }}>
          <Text variant="label">{t("family.role")}</Text>
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { value: "member", label: t("role.member") },
              { value: "admin", label: t("role.admin") },
            ]}
          />
        </View>
        <Notice tone="info">{t("family.invite.note")}</Notice>
      </View>
      <View style={{ marginTop: s.xl }}>
        <Button title={t("family.invite")} loading={m.isPending} disabled={!isE164(phone)} onPress={() => m.mutate(undefined)} />
      </View>
    </Screen>
  );
}