import { router } from "expo-router";
import { useTheme } from "@/theme/ThemeProvider";

export function handleAndroidBack() {
  if (!router.canGoBack()) return false;
  router.back();
  return true;
}

export function useStackOptions() {
  const { colors } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.bg },
    headerTintColor: colors.text,
    headerTitleStyle: { fontFamily: "Manrope_700Bold" as const, fontSize: 17 },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: "minimal" as const,
    contentStyle: { backgroundColor: colors.bg },
  };
}
