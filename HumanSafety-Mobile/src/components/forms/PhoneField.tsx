import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { Icon, Text } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";

const COUNTRIES = [
  { name: "India", nameKey: "country.in", flag: "🇮🇳", code: "+91" },
  { name: "United States", nameKey: "country.us", flag: "🇺🇸", code: "+1" },
  { name: "United Kingdom", nameKey: "country.gb", flag: "🇬🇧", code: "+44" },
  { name: "Canada", nameKey: "country.ca", flag: "🇨🇦", code: "+1" },
  { name: "United Arab Emirates", nameKey: "country.ae", flag: "🇦🇪", code: "+971" },
  { name: "Australia", nameKey: "country.au", flag: "🇦🇺", code: "+61" },
  { name: "Bangladesh", nameKey: "country.bd", flag: "🇧🇩", code: "+880" },
  { name: "Nepal", nameKey: "country.np", flag: "🇳🇵", code: "+977" },
  { name: "Pakistan", nameKey: "country.pk", flag: "🇵🇰", code: "+92" },
  { name: "Sri Lanka", nameKey: "country.lk", flag: "🇱🇰", code: "+94" },
  { name: "Singapore", nameKey: "country.sg", flag: "🇸🇬", code: "+65" },
  { name: "Germany", nameKey: "country.de", flag: "🇩🇪", code: "+49" },
  { name: "France", nameKey: "country.fr", flag: "🇫🇷", code: "+33" },
  { name: "Japan", nameKey: "country.jp", flag: "🇯🇵", code: "+81" },
  { name: "South Africa", nameKey: "country.za", flag: "🇿🇦", code: "+27" },
] as const;

export interface PhoneFieldProps {
  countryCode: string;
  onCountryCode: (v: string) => void;
  number: string;
  onNumber: (v: string) => void;
  error?: string | null;
}

/** Unified country code + phone input; caller builds E.164 with buildE164(). */
export function PhoneField({
  countryCode,
  onCountryCode,
  number,
  onNumber,
  error,
}: PhoneFieldProps) {
  const { t } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const s = theme.spacing ?? tokenSpacing;
  const r = theme.radius ?? tokenRadius;

  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState(
    () => COUNTRIES.find((c) => c.code === countryCode) ?? COUNTRIES[0]!
  );

  // Keep the flag in sync when the parent changes the calling code (adjusting state during render, not in an effect).
  if (selectedCountry.code !== countryCode) {
    const match = COUNTRIES.find((c) => c.code === countryCode);
    if (match) setSelectedCountry(match);
  }

  const activeCountry = useMemo(
    () => selectedCountry ?? COUNTRIES.find((c) => c.code === countryCode) ?? COUNTRIES[0]!,
    [selectedCountry, countryCode]
  );

  const handleDigits = (text: string) => {
    onNumber(text.replace(/[^\d]/g, ""));
  };

  return (
    <View style={{ gap: s.xs + 2 }}>
      <Text variant="label" style={{ color: colors.text }}>
        {t("field.phone")}
      </Text>

      <View
        style={{
          minHeight: 54,
          flexDirection: "row",
          alignItems: "center",
          borderRadius: r.md,
          borderWidth: 1,
          borderColor: error ? colors.dangerBorder : colors.border,
          backgroundColor: colors.surface,
          overflow: "hidden",
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("field.chooseCountry")}: ${t(activeCountry.nameKey)} ${countryCode}`}
          onPress={() => setPickerOpen(true)}
          style={{
            height: "100%",
            minHeight: 52,
            paddingHorizontal: s.md,
            flexDirection: "row",
            alignItems: "center",
            gap: s.xs + 2,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          <Text style={{ fontSize: 16 }}>{activeCountry.flag}</Text>
          <Text variant="bodyStrong" style={{ color: colors.text }}>
            {countryCode}
          </Text>
          <Icon name="chevronDown" size={16} color={colors.textMuted} />
        </Pressable>

        <View
          style={{
            width: 1,
            alignSelf: "stretch",
            marginVertical: s.sm,
            backgroundColor: colors.border,
          }}
        />

        <TextInput
          value={number}
          onChangeText={handleDigits}
          accessibilityLabel={t("field.phone")}
          placeholder={t("field.phonePlaceholder")}
          placeholderTextColor={colors.textMuted}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={15}
          style={{
            flex: 1,
            height: 52,
            paddingHorizontal: s.md,
            fontSize: 15,
            color: colors.text,
          }}
        />
      </View>

      {error ? (
        <Text variant="caption" style={{ color: colors.danger }}>
          {error}
        </Text>
      ) : null}

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
        statusBarTranslucent
      >
        <Pressable
          onPress={() => setPickerOpen(false)}
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: "center",
            padding: s.xl,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            accessibilityViewIsModal
            style={{
              maxHeight: "74%",
              borderRadius: r.lg,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              backgroundColor: colors.surface,
              padding: s.lg,
              gap: s.md,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text variant="title">{t("field.chooseCountry")}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("common.close")}
                onPress={() => setPickerOpen(false)}
                style={{
                  paddingHorizontal: s.sm + 2,
                  paddingVertical: s.xs,
                  borderRadius: r.sm,
                  backgroundColor: colors.surfaceAlt,
                }}
              >
                <Text variant="caption" style={{ color: colors.accent }}>
                  {t("common.close")}
                </Text>
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {COUNTRIES.map((country) => {
                const isSelected =
                  country.name === activeCountry.name && country.code === countryCode;
                return (
                  <Pressable
                    key={`${country.name}-${country.code}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${country.name} ${country.code}`}
                    onPress={() => {
                      setSelectedCountry(country);
                      onCountryCode(country.code);
                      setPickerOpen(false);
                    }}
                    style={{
                      minHeight: 48,
                      paddingHorizontal: s.sm,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: s.md,
                      borderRadius: r.sm,
                      backgroundColor: isSelected ? colors.primarySoft : "transparent",
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 16 }}>{country.flag}</Text>
                    <Text style={{ flex: 1, color: colors.text }}>{t(country.nameKey)}</Text>
                    <Text
                      variant="bodyStrong"
                      style={{ color: isSelected ? colors.accent : colors.textMuted }}
                    >
                      {country.code}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}