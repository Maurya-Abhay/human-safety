import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, Text } from "@/components/ui";
import { PhoneField } from "@/components/forms/PhoneField";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { buildE164, isE164 } from "@/utils/phone";

export default function UserRegister() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [cc, setCc] = useState("+91");
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = buildE164(cc, number);

  const submit = async () => {
    setError(null);
    if (!isE164(phone)) return setError(t("err.phone"));
    setBusy(true);
    try {
      await api.auth.otpRequest(phone);
      router.push({ pathname: "/(auth)/verify-otp", params: { phone, mode: "register" } });
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.sm }}>
        <Text variant="heading">{t("auth.register.heading")}</Text>
        <Text color="muted">{t("auth.register.body")}</Text>
      </View>

      <View style={{ marginTop: s.lg, gap: s.md }}>
        <PhoneField countryCode={cc} onCountryCode={setCc} number={number} onNumber={setNumber} />
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </View>

      <View style={{ marginTop: s.xl }}>
        <Button title={t("auth.otp.request")} onPress={submit} loading={busy} />
      </View>
    </Screen>
  );
}