import React, { useEffect } from "react";
import { BackHandler, Platform, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { configError } from "@/api/instance";
import { BrandHeader, Notice, Screen, Text } from "@/components/ui";
import { OfflineBanner } from "@/components/OfflineBanner";
import { AuthProvider } from "@/providers/AuthProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import { ToastProvider } from "@/providers/ToastProvider";
import { I18nProvider, useI18n } from "@/localization/I18nProvider";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { handleAndroidBack } from "@/components/navigation";
import { configureNotifications } from "@/notifications/push";
import { useNotificationRouting } from "@/notifications/useNotificationRouting";

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotifications();

function Shell() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const [fontsReady, fontError] = useFonts({
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useNotificationRouting();

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", handleAndroidBack);
    return () => subscription.remove();
  }, []);

  const ready = fontsReady || !!fontError;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (configError) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.md }}>
          <BrandHeader />
          <Notice tone="danger" title={t("config.error.title")}>
            {configError}
          </Notice>
          <Text color="muted">
            {t("config.error.body")}
          </Text>
        </View>
      </Screen>
    );
  }

  if (!fontsReady && !fontError) return null;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <StatusBar style={theme.scheme === "dark" ? "light" : "dark"} />
      <OfflineBanner />
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <QueryProvider>
            <ToastProvider>
              <AuthProvider>
                <Shell />
              </AuthProvider>
            </ToastProvider>
          </QueryProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}