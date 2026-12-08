import React from "react";
import { router, Tabs } from "expo-router";
import { Button, Icon, Notice, Screen, BrandHeader, Text, type IconName } from "@/components/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useOrg } from "@/features/org/useOrg";
import { useApiQuery } from "@/hooks/useApi";
import { api } from "@/api/instance";

export default function OrgTabs() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { t } = useI18n();
  const { signOut, setIntent, chooseWorkspace, reloadMemberships } = useAuth();
  const { membership, isAdmin, verified } = useOrg();
  const unread = useApiQuery(["unread"], () => api.notifications.unread(), { refetchInterval: 60_000, enabled: verified });

  // The server rejects every operational call for an unverified/suspended organization (403), so do not pretend otherwise.
  if (membership && !verified) return (
    <Screen>
      <BrandHeader />
      <Notice tone="warning" title={t("org.blocked.title")}>{t("org.blocked.body", { name: membership.name })}</Notice>
      <Text variant="small" color="muted">{t("org.blocked.web")}</Text>
      <Button title={t("common.refresh")} variant="secondary" icon="refresh" onPress={reloadMemberships} />
      <Button title={t("workspace.personal")} variant="secondary" onPress={() => { setIntent("user"); chooseWorkspace({ kind: "user" }); router.replace("/"); }} />
      <Button title={t("common.signOut")} variant="text" onPress={signOut} />
    </Screen>
  );

  const tab = (name: string, title: Parameters<typeof t>[0], icon: IconName, opts: { hidden?: boolean; badge?: number } = {}) => (
    <Tabs.Screen name={name} options={{ title: t(title), href: opts.hidden ? null : undefined, tabBarIcon: ({ color }) => <Icon name={icon} color={color} />, tabBarBadge: opts.badge && opts.badge > 0 ? Math.min(opts.badge, 99) : undefined }} />
  );
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, headerShadowVisible: false, headerTitleAlign: "left", headerTitleStyle: { fontFamily: "Manrope_800ExtraBold", fontSize: 24, letterSpacing: -0.5 }, tabBarActiveTintColor: colors.accent, tabBarInactiveTintColor: colors.textMuted, tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: colors.border, height: 68 + insets.bottom, paddingTop: 8, paddingBottom: 6 + insets.bottom }, tabBarLabelStyle: { fontSize: 11, fontFamily: "Manrope_700Bold" } }}>
      {tab("overview", "otab.overview", "home")}
      {tab("requests", "otab.requests", "clipboard")}
      {tab("services", "otab.services", "briefcase")}
      {tab("team", "otab.team", "users", { hidden: !isAdmin })}
      {tab("account", "otab.account", "user", { badge: unread.data?.unread })}
    </Tabs>
  );
}
