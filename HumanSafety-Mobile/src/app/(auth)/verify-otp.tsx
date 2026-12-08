import React, { useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, Text } from "@/components/ui";
import { registrationProof, useCountdown } from "@/features/auth/flow";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { isOtp } from "@/utils/validation";

const OTP_LENGTH = 6;

export default function VerifyOtp() {
  const { t } = useI18n();
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;
  const { phone = "" } = useLocalSearchParams<{ phone: string }>();

  const [otp, setOtp] = useState("");
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { left, restart } = useCountdown(60);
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

  const verify = async () => {
    setError(null);
    if (!isOtp(otp)) return setError(t("err.otp"));
    setBusy(true);
    try {
      const res = await api.auth.otpVerify(phone, otp);
      registrationProof.set(phone, res.proof);
      setOtp("");
      router.replace({ pathname: "/(auth)/set-password", params: { phone } });
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    setInfo(null);
    try {
      await api.auth.otpRequest(phone);
      restart(60);
      setInfo(t("auth.otp.resent"));
    } catch (e) {
      setError(describeError(e, t));
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.sm }}>
        <Text variant="heading">{t("auth.otp.heading")}</Text>
        <Text color="muted">{t("auth.otp.body", { phone })}</Text>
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

        {info ? <Notice tone="success">{info}</Notice> : null}
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </View>

      <View style={{ marginTop: s.xl, gap: s.sm }}>
        <Button title={t("auth.otp.verify")} onPress={verify} loading={busy} />
        <Button
          title={left > 0 ? t("auth.otp.resendIn", { s: left }) : t("auth.otp.resend")}
          variant="text"
          disabled={left > 0}
          onPress={resend}
        />
      </View>
    </Screen>
  );
}