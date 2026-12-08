import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Button, LogoMark, Notice, Screen, Text, TextField } from "@/components/ui";
import { PhoneField } from "@/components/forms/PhoneField";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";
import { isApiError } from "@/api/errors";
import { describeError } from "@/utils/errors-ui";
import { buildE164, isE164 } from "@/utils/phone";

/** Every account uses the same phone-and-password sign-in. Organization access is granted after approval. */
export function LoginForm() {
  const { t } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const s = theme.spacing ?? tokenSpacing;
  const f = theme.font ?? tokenFont;
  const { signIn } = useAuth();

  const [cc, setCc] = useState("+91");
  const [number, setNumber] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = buildE164(cc, number);

  const submit = async () => {
    setError(null);
    if (!isE164(phone)) return setError(t("err.phone"));
    if (!password) return setError(t("err.passwordRequired"));

    setBusy(true);
    try {
      await signIn(phone, password);
      router.replace("/");
    } catch (e) {
      setError(
        isApiError(e) && e.code === "INVALID_CREDENTIALS"
          ? t("err.invalidCredentials")
          : describeError(e, t)
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: "center", gap: s.sm, paddingTop: s.md, paddingBottom: s.md }}>
        <LogoMark size={64} />
        <Text
          variant="heading"
          style={{ fontSize: 28, lineHeight: 34, marginTop: s.xs, textAlign: "center" }}
        >
          {t("auth.userLogin.heading")}
        </Text>
        <Text color="muted" style={{ textAlign: "center", maxWidth: 290 }}>
          {t("auth.userLogin.sub")}
        </Text>
      </View>

      <View style={{ gap: s.md }}>
        <PhoneField
          countryCode={cc}
          onCountryCode={setCc}
          number={number}
          onNumber={setNumber}
        />
        <TextField
          label={t("field.password")}
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete="current-password"
          textContentType="password"
        />
        <View style={{ alignItems: "flex-end", marginTop: -s.xs }}>
          <Button
            title={t("auth.forgot.link")}
            variant="text"
            onPress={() => router.push("/(auth)/forgot-password")}
            style={{ minHeight: 34, paddingHorizontal: 0 }}
          />
        </View>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </View>

      <View style={{ marginTop: s.lg, gap: s.md }}>
        <Button title={t("auth.signIn")} onPress={submit} loading={busy} />

        <View style={{ flexDirection: "row", alignItems: "center", gap: s.md, marginVertical: s.xs }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <Text
            style={{
              fontFamily: f.xb,
              fontSize: 10.5,
              letterSpacing: 1.2,
              color: colors.textMuted,
              textTransform: "uppercase",
            }}
          >
            {t("auth.newHere")}
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>

        <Button
          title={t("auth.register.link")}
          variant="secondary"
          onPress={() => router.push("/(auth)/user-register")}
        />
      </View>
    </Screen>
  );
}