import React, { useEffect, useState } from "react";
import { View } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";

export function OfflineBanner() {
  const [online, setOnline] = useState(true);
  const { t } = useI18n();
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const unsub = NetInfo.addEventListener((st) => {
      setOnline(st.isConnected !== false && st.isInternetReachable !== false);
    });
    return () => unsub();
  }, []);

  if (online) return null;

  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: colors.warningSoft,
        paddingTop: insets.top + s.xxs,
        paddingBottom: s.xs,
        paddingHorizontal: s.md,
      }}
    >
      <Text variant="small" style={{ color: colors.warning, fontFamily: f.b }}>
        {t("net.offline")}
      </Text>
    </View>
  );
}