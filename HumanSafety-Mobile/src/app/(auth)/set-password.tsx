import React, { useState } from "react";
import { Switch, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { isApiError } from "@/api/errors";
import { env } from "@/config/env";
import { Button, Notice, Screen, Text, TextField } from "@/components/ui";
import { registrationProof } from "@/features/auth/flow";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { isValidPassword, PASSWORD_MIN } from "@/utils/validation";

export default function SetPassword() {
  const { t } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const s = theme.spacing ?? tokenSpacing;
  const { register } = useAuth();
  const { phone = "" } = useLocalSearchParams<{ phone: string }>();

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const proof = registrationProof.take(phone);
    if (!proof) return setError(t("err.proofMissing"));
    if (name.trim().length < 2) return setError(t("err.name"));
    if (!isValidPassword(password)) return setError(t("err.passwordShort", { n: PASSWORD_MIN }));
    if (password !== confirm) return setError(t("err.passwordMismatch"));
    if (!agree) return setError(t("err.agree"));

    setBusy(true);
    try {
      await register({ phone, displayName: name.trim(), password, proof });
      registrationProof.clear();
      await Promise.allSettled([
        api.privacy.record({ type: "terms", version: env.consentVersion, granted: true }),
        api.privacy.record({ type: "privacy-policy", version: env.consentVersion, granted: true }),
      ]);
      router.replace("/");
    } catch (e) {
      if (isApiError(e) && (e.code === "PROOF_INVALID" || e.code === "PHONE_IN_USE")) {
        registrationProof.clear();
      }
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.sm }}>
        <Text variant="heading">{t("auth.setPassword.heading")}</Text>
      </View>

      <View style={{ marginTop: s.lg, gap: s.md }}>
        <TextField
          label={t("field.displayName")}
          value={name}
          onChangeText={setName}
          autoComplete="name"
          textContentType="name"
        />
        <TextField
          label={t("field.password")}
          value={password}
          onChangeText={setPassword}
          secure
          autoComplete="new-password"
          textContentType="newPassword"
          hint={t("hint.password", { n: PASSWORD_MIN })}
        />
        <TextField
          label={t("field.confirmPassword")}
          value={confirm}
          onChangeText={setConfirm}
          secure
          autoComplete="new-password"
          textContentType="newPassword"
        />

        <View style={{ flexDirection: "row", alignItems: "center", gap: s.sm + 2, paddingVertical: s.xs }}>
          <Switch
            value={agree}
            onValueChange={setAgree}
            accessibilityLabel={t("auth.agree")}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
          <Text style={{ flex: 1 }}>
            {t("auth.agreePrefix")}{" "}
            <Text
              accessibilityRole="link"
              onPress={() => router.push("/terms")}
              style={{ color: colors.primary, textDecorationLine: "underline" }}
            >
              {t("auth.termsLink")}
            </Text>{" "}
            {t("auth.agreeAnd")}{" "}
            <Text
              accessibilityRole="link"
              onPress={() => router.push("/privacy-policy")}
              style={{ color: colors.primary, textDecorationLine: "underline" }}
            >
              {t("auth.privacyLink")}
            </Text>
            .
          </Text>
        </View>

        {error ? <Notice tone="danger">{error}</Notice> : null}
      </View>

      <View style={{ marginTop: s.xl }}>
        <Button title={t("auth.register.create")} onPress={submit} loading={busy} />
      </View>
    </Screen>
  );
}