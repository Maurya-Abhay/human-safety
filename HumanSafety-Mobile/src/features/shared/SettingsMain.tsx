import React from "react";
import { Linking, View } from "react-native";
import { router } from "expo-router";
import { Card, Chip, ChipRow, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme, type ThemePreference } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { env } from "@/config/env";

const THEMES: ThemePreference[] = ["system", "light", "dark"];

export default function SettingsMain() {
  const { t, lang, setLanguage } = useI18n();
  const s = useTheme().spacing ?? tokenSpacing;
  const { preference, setPreference } = useTheme();
  const selectLanguage = setLanguage as (next: "en" | "hi" | "hinglish") => void;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Section title={t("set.appearance")}>
          <ChipRow>
            {THEMES.map((p) => (
              <Chip
                key={p}
                label={t(`theme.${p}`)}
                selected={preference === p}
                onPress={() => setPreference(p)}
              />
            ))}
          </ChipRow>
        </Section>

        <Section title={t("set.language")}>
          <View style={{ gap: s.xs }}>
            <ChipRow>
              <Chip label="English" selected={lang === "en"} onPress={() => selectLanguage("en")} />
              <Chip label="हिन्दी" selected={lang === "hi"} onPress={() => selectLanguage("hi")} />
              <Chip label="Hinglish" selected={lang === "hinglish"} onPress={() => selectLanguage("hinglish")} />
            </ChipRow>
            <Text variant="caption" color="muted">{t("set.language.note")}</Text>
          </View>
        </Section>

        <Card>
          <Row icon="file" title={t("auth.viewTerms")} onPress={() => router.push("/terms")} />
          <Row icon="lock" title={t("auth.viewPrivacy")} onPress={() => router.push("/privacy-policy")} />
          <Row
            icon="alert"
            title={t("set.disclaimer")}
            onPress={() => void Linking.openURL(`${env.apiOrigin}/emergency-disclaimer`)}
          />
        </Card>

        <Notice tone="neutral">{t("set.version", { v: env.appVersion })}</Notice>
      </View>
    </Screen>
  );
}