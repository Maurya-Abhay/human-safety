import React, { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { router } from "expo-router";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { BrandHeader, Button, Icon, Screen, Text } from "@/components/ui";
import { useI18n, type Language } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";

const languageOptions: { value: Language; label: string; shortLabel: string }[] = [
  { value: "en", label: "English", shortLabel: "EN" },
  { value: "hi", label: "हिन्दी", shortLabel: "हि" },
  { value: "hinglish", label: "Hinglish", shortLabel: "HI" },
];

function Hero() {
  const theme = useTheme();
  const colors = theme.colors;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;

  const badgeStyle = {
    position: "absolute" as const,
    width: 40,
    height: 40,
    borderRadius: r.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  return (
    <View style={{ alignItems: "center", justifyContent: "center", height: 240 }}>
      <Svg width={240} height={240} viewBox="0 0 250 250">
        <Defs>
          <LinearGradient id="sh" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.primaryEnd} />
            <Stop offset="1" stopColor={colors.primary} />
          </LinearGradient>
        </Defs>
        <Circle cx={125} cy={125} r={120} fill="none" stroke={colors.border} strokeWidth={1} />
        <Circle cx={125} cy={125} r={90} fill={colors.primarySoft} stroke={colors.borderStrong} strokeWidth={1} />
        <Path
          d="M125 54 L182 75 V125 C182 158 159 182 125 196 C91 182 68 158 68 125 V75 Z"
          fill="url(#sh)"
        />
        <Path
          d="M100 124 L119 143 L151 105"
          fill="none"
          stroke={colors.textOnPrimary}
          strokeWidth={11}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <View style={[badgeStyle, { top: 26, right: s.lg }]}>
        <Icon name="shield" size={19} color={colors.accent} />
      </View>
      <View style={[badgeStyle, { bottom: 30, left: s.lg }]}>
        <Icon name="users" size={19} color={colors.accent} />
      </View>
    </View>
  );
}

export default function Welcome() {
  const { t, lang, setLanguage } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);

  return (
    <Screen scroll={false}>
      <View
        style={{
          paddingTop: s.xl,
          marginTop: s.sm,
          paddingBottom: s.xs,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <BrandHeader size={38} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("set.language")}
          accessibilityHint={t("set.language.note")}
          onPress={() => setLanguagePickerVisible(true)}
          style={{
            minHeight: 42,
            flexDirection: "row",
            alignItems: "center",
            gap: s.xs,
            paddingHorizontal: s.md,
            borderRadius: r.pill,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            backgroundColor: colors.surface,
          }}
        >
          <Icon name="globe" size={18} color={colors.accent} />
          <Text variant="caption" color="primary">{languageOptions.find((option) => option.value === lang)?.shortLabel}</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1, justifyContent: "space-evenly", paddingTop: s.sm, paddingBottom: s.md }}>
        <Hero />
        <View style={{ alignItems: "center", gap: s.sm, paddingHorizontal: s.xs }}>
          <Text
            style={{
              fontFamily: "Manrope_800ExtraBold",
              fontSize: 11.5,
              letterSpacing: 1.6,
              color: colors.accent,
              textTransform: "uppercase",
            }}
          >
            {t("welcome.eyebrow")}
          </Text>
          <Text
            style={{
              fontFamily: "Manrope_800ExtraBold",
              fontSize: 31,
              lineHeight: 37,
              letterSpacing: -0.7,
              textAlign: "center",
            }}
          >
            {t("welcome.title1")}
            {"\n"}
            <Text style={{ fontFamily: "Manrope_800ExtraBold", fontSize: 31, lineHeight: 37, letterSpacing: -0.7, color: colors.accent }}>
              {t("welcome.title2")}
            </Text>
          </Text>
          <Text color="muted" style={{ textAlign: "center", maxWidth: 300 }}>
            {t("welcome.tagline")}
          </Text>
        </View>
      </View>

      <View style={{ gap: s.md, paddingBottom: s.sm }}>
        <Button
          title={t("welcome.getStarted")}
          icon="chevronRight"
          onPress={() => router.push("/(auth)/user-register")}
        />
        <Button
          title={t("welcome.existingAccount")}
          variant="secondary"
          onPress={() => router.push("/(auth)/user-login")}
        />
        <Text variant="caption" color="muted" style={{ marginTop: 2, textAlign: "center" }}>
          {t("disclaimer.notDispatch")}
        </Text>
      </View>

      <Modal
        visible={languagePickerVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLanguagePickerVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", padding: s.xl }}>
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: colors.surface,
              borderRadius: r.lg,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              padding: s.xl,
              gap: s.md,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text variant="title" accessibilityRole="header">{t("set.language")}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("common.close")}
                onPress={() => setLanguagePickerVisible(false)}
                hitSlop={8}
              >
                <Icon name="x" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
            <Text color="muted">{t("set.language.note")}</Text>
            <View style={{ gap: s.sm }}>
              {languageOptions.map((option) => {
                const selected = lang === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setLanguage(option.value);
                      setLanguagePickerVisible(false);
                    }}
                    style={{
                      minHeight: 48,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingHorizontal: s.md,
                      borderRadius: r.md,
                      borderWidth: 1,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.primarySoft : colors.surface,
                    }}
                  >
                    <Text color={selected ? "primary" : undefined}>{option.label}</Text>
                    {selected ? <Icon name="check" size={18} color={colors.accent} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}