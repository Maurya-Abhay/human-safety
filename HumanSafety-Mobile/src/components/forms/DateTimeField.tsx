import React, { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Icon, Text } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { formatDateTime } from "@/utils/format";
import { radius, spacing as tokenSpacing } from "@/theme/tokens";

export function DateTimeField({
  label,
  value,
  onChange,
  minimumDate,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
}) {
  const { locale } = useI18n();
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;
  const r = theme.radius ?? radius;
  const [showIos, setShowIos] = useState(false);

  const openAndroid = () =>
    DateTimePickerAndroid.open({
      value,
      mode: "date",
      minimumDate,
      onChange: (e: DateTimePickerEvent, d?: Date) => {
        if (e.type !== "set" || !d) return;
        DateTimePickerAndroid.open({
          value: d,
          mode: "time",
          is24Hour: false,
          onChange: (e2, t) => {
            if (e2.type === "set" && t) {
              const next = new Date(d);
              next.setHours(t.getHours(), t.getMinutes(), 0, 0);
              onChange(next);
            }
          },
        });
      },
    });

  return (
    <View style={{ gap: s.xs }}>
      <Text variant="label">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDateTime(value.toISOString(), locale)}`}
        onPress={() => (Platform.OS === "android" ? openAndroid() : setShowIos((prev) => !prev))}
        style={{
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: s.md,
          paddingHorizontal: s.md,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: r.md,
          backgroundColor: colors.surface,
        }}
      >
        <Icon name="calendar" size={20} color={colors.textMuted} />
        <Text>{formatDateTime(value.toISOString(), locale)}</Text>
      </Pressable>
      {Platform.OS === "ios" && showIos ? (
        <DateTimePicker
          value={value}
          mode="datetime"
          display="inline"
          minimumDate={minimumDate}
          onChange={(_, d) => d && onChange(d)}
        />
      ) : null}
    </View>
  );
}