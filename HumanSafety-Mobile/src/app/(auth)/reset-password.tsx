import React, { useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, Text, TextField } from "@/components/ui";
import { useToast } from "@/providers/ToastProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { isOtp, isValidPassword, PASSWORD_MIN } from "@/utils/validation";

const OTP_LENGTH = 6;

export default function ResetPassword() {
  const { t } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;
  const { phone = "" } = useLocalSearchParams<{ phone: string }>();

  const [otp, setOtp] = useState("");
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRefs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(OTP_LENGTH - 1, index));
    boxRefs.current[clamped]?.focus();
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const digits = rawValue.replace(/\D/g, "");
    if (!digits) {
      const chars = otp.split("");
      chars[index] = "";
      setOtp(chars.join(""));
      return;
    }

    const nextChars = Array.from({ length: OTP_LENGTH }, (_, i) => otp[i] ?? "");
    if (digits.length > 1) {
      const pasted = digits.slice(0, OTP_LENGTH);
      for (let i = 0; i < pasted.length; i += 1) {
        nextChars[i] = pasted[i] ?? "";
      }
      const joined = nextChars.join("").slice(0, OTP_LENGTH);
      setOtp(joined);
      focusBox(Math.min(pasted.length, OTP_LENGTH - 1));
      return;
    }

    nextChars[index] = digits[0] ?? "";
    const joined = nextChars.join("").slice(0, OTP_LENGTH);
    setOtp(joined);
    if (index < OTP_LENGTH - 1) {
      focusBox(index + 1);
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === "Backspace" && !otp[index] && index > 0) {
      const chars = otp.split("");
      chars[index - 1] = "";
      setOtp(chars.join(""));
      focusBox(index - 1);
    }
  };

  const submit = async () => {
    setError(null);
    if (!isOtp(otp)) return setError(t("err.otp"));
    if (!isValidPassword(password)) return setError(t("err.passwordShort", { n: PASSWORD_MIN }));
    if (password !== confirm) return setError(t("err.passwordMismatch"));

    setBusy(true);
    try {
      await api.auth.reset({ phone, otp, newPassword: password });
      toast.show(t("auth.reset.done"), "success");
      router.replace("/(auth)/welcome");
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.sm }}>
        <Text variant="heading">{t("auth.reset.heading")}</Text>
      </View>

      <View style={{ marginTop: s.lg, gap: s.md }}>
        <View style={{ gap: s.xs }}>
          <Text variant="label" style={{ color: colors.text }}>{t("field.otp")}</Text>
          <Pressable
            onPress={() => focusBox(Math.min(otp.length, OTP_LENGTH - 1))}
            style={{ flexDirection: "row", justifyContent: "space-between", gap: s.xs }}
          >
            {Array.from({ length: OTP_LENGTH }, (_, index) => {
              const char = otp[index] ?? "";
              const active = focusedIndex === index;
              return (
                <TextInput
                  key={index}
                  ref={(el) => {
                    boxRefs.current[index] = el;
                  }}
                  value={char}
                  onChangeText={(val) => handleDigitChange(index, val)}
                  onKeyPress={({ nativeEvent }) => handleKeyPress(index, nativeEvent.key)}
                  onFocus={() => setFocusedIndex(index)}
                  onBlur={() => setFocusedIndex((cur) => (cur === index ? null : cur))}
                  keyboardType="number-pad"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  textContentType={index === 0 ? "oneTimeCode" : "none"}
                  maxLength={OTP_LENGTH}
                  selectTextOnFocus
                  accessibilityLabel={`${t("field.otp")} ${index + 1}`}
                  style={{
                    flex: 1,
                    minHeight: 56,
                    borderWidth: active ? 1.5 : 1,
                    borderRadius: r.md,
                    borderColor: error ? colors.danger : active ? colors.primaryEnd : colors.border,
                    backgroundColor: colors.surface,
                    color: colors.text,
                    fontSize: 20,
                    fontFamily: f.xb,
                    textAlign: "center",
                  }}
                />
              );
            })}
          </Pressable>
        </View>

        <TextField
          label={t("field.newPassword")}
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
        <Notice tone="info">{t("auth.reset.note")}</Notice>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </View>

      <View style={{ marginTop: s.xl }}>
        <Button title={t("auth.reset.submit")} onPress={submit} loading={busy} />
      </View>
    </Screen>
  );
}