import React from "react";
import { Pressable, View } from "react-native";
import { router, Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";
import { useI18n } from "@/localization/I18nProvider";
import { useApiQuery } from "@/hooks/useApi";
import { api } from "@/api/instance";

export default function UserTabs() {
  const theme = useTheme();
  const colors = theme.colors;
  const scheme = theme.scheme;
  const setPreference = theme.setPreference;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const unread = useApiQuery(["unread"], () => api.notifications.unread(), { refetchInterval: 60_000 });

  const tab = (
    name: string,
    title: Parameters<typeof t>[0],
    icon: IconName,
    badge?: number,
    extra: object = {}
  ) => (
    <Tabs.Screen
      name={name}
      options={{
        ...extra,
        title: t(title),
        tabBarIcon: ({ color }) => <Icon name={icon} color={color} />,
        tabBarBadge: badge && badge > 0 ? Math.min(badge, 99) : undefined,
        tabBarAccessibilityLabel: t(title),
      }}
    />
  );

  const headerRight = () => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: s.xs, marginRight: s.xs }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(scheme === "dark" ? "theme.switchToLight" : "theme.switchToDark")}
        hitSlop={s.sm}
        onPress={() => setPreference(scheme === "dark" ? "light" : "dark")}
        style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center" }}
      >
        <Icon name={scheme === "dark" ? "sun" : "moon"} color={colors.text} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("notif.title")}
        hitSlop={s.sm}
        onPress={() => router.push("/(user)/notifications")}
        style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center" }}
      >
        <Icon name="bell" color={colors.text} />
        {unread.data?.unread ? (
          <View
            style={{
              position: "absolute",
              top: 8,
              right: 8,
              width: 9,
              height: 9,
              borderRadius: 5,
              backgroundColor: colors.danger,
              borderWidth: 1,
              borderColor: colors.surface,
            }}
          />
        ) : null}
      </Pressable>
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerTitleAlign: "left",
        headerTitleStyle: { fontFamily: f.xb, fontSize: 26, letterSpacing: -0.5 },
        headerRight,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          height: 68 + insets.bottom,
          paddingTop: s.sm,
          paddingBottom: 6 + insets.bottom,
        },
        tabBarLabelStyle: { fontSize: 11, fontFamily: f.b },
      }}
    >
      {tab("home", "tab.home", "home", undefined, { headerShown: false })}
      <Tabs.Screen name="safety" options={{ href: null, title: t("tab.safety") }} />
      {tab("family", "tab.family", "users")}
      {tab("activity", "tab.activity", "activity", unread.data?.unread)}
      {tab("profile", "tab.profile", "user")}
    </Tabs>
  );
}