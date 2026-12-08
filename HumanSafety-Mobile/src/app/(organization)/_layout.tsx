import React from "react";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { useStackOptions } from "@/components/navigation";
import { useI18n } from "@/localization/I18nProvider";

export default function OrgLayout() {
  const { status, workspace } = useAuth();
  const { t } = useI18n();
  const options = useStackOptions();
  if (status === "signedOut") return <Redirect href="/(auth)/welcome" />;
  if (!workspace || workspace.kind !== "org") return <Redirect href="/" />;
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="requests/[caseId]" options={{ title: t("case.title") }} />
      <Stack.Screen name="services/edit" options={{ title: t("orgp.edit") }} />
      <Stack.Screen name="organization-profile/index" options={{ title: t("orgp.title") }} />
      <Stack.Screen name="notifications/index" options={{ title: t("notif.title") }} />
      <Stack.Screen name="notifications/preferences" options={{ title: t("notif.prefs") }} />
      <Stack.Screen name="settings/index" options={{ title: t("set.title") }} />
      <Stack.Screen name="settings/devices" options={{ title: t("set.devices") }} />
      <Stack.Screen name="support/index" options={{ title: t("sup.title") }} />
      <Stack.Screen name="support/new" options={{ title: t("sup.new") }} />
      <Stack.Screen name="support/[id]" options={{ title: t("sup.detail") }} />
    </Stack>
  );
}
