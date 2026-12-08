import React, { useEffect } from "react";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { useStackOptions } from "@/components/navigation";
import { useI18n } from "@/localization/I18nProvider";
import { LocationShareProvider } from "@/providers/LocationShareProvider";
import { SafetyProvider } from "@/safety/SafetyProvider";
import { registerForPush, getPushPermission } from "@/notifications/push";

export default function UserLayout() {
  const { status, workspace } = useAuth();
  const { t } = useI18n();
  const options = useStackOptions();

  // Silent re-registration only when permission was already granted; the prompt lives behind the education screen.
  useEffect(() => {
    if (status === "signedIn") {
      getPushPermission()
        .then((perm) => (perm === "granted" ? registerForPush(false) : undefined))
        .catch(() => undefined);
    }
  }, [status]);

  if (status === "signedOut") return <Redirect href="/(auth)/welcome" />;
  if (workspace?.kind === "org") return <Redirect href="/" />;

  const title = (name: string, key: Parameters<typeof t>[0]) => (
    <Stack.Screen name={name} options={{ title: t(key) }} />
  );

  return (
    <LocationShareProvider>
      <SafetyProvider>
        <Stack screenOptions={options}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {title("sos/index", "sos.title")}
          {title("sos/review", "sos.review.title")}
          <Stack.Screen
            name="sos/countdown"
            options={{ title: t("cd.title"), headerBackVisible: false, gestureEnabled: false }}
          />
          {title("sos/[id]", "sos.status.title")}
          {title("sos/history", "sos.history")}
          {title("family/create", "family.create")}
          {title("family/[id]", "family.title")}
          {title("family/invite", "family.invite")}
          {title("family/invitations", "family.invitations")}
          {title("family/invite-link", "famlink.title")}
          {title("family/join", "famlink.join")}
          {title("trusted-contacts/index", "contacts.title")}
          {title("trusted-contacts/add", "contacts.add")}
          {title("trusted-contacts/[id]", "contacts.detail")}
          {title("trusted-contacts/incoming", "contacts.incoming")}
          {title("location/index", "loc.title")}
          {title("location/start", "loc.start")}
          {title("location/[id]", "loc.detail")}
          {title("location/view/[id]", "loc.viewing")}
          {title("check-ins/index", "chk.title")}
          {title("check-ins/new", "chk.new")}
          {title("check-ins/[id]", "chk.detail")}
          {title("safety/nearby-places", "places.title")}
          {title("safety/test-mode", "test.title")}
          {title("safety/offline-emergency", "offline.title")}
          {title("organizations/index", "org.nearby")}
          {title("organizations/[id]", "org.detail")}
          {title("service-requests/index", "req.title")}
          {title("service-requests/new", "req.new")}
          {title("service-requests/[id]", "req.detail")}
          {title("notifications/index", "notif.title")}
          {title("notifications/preferences", "notif.prefs")}
          {title("incidents/index", "inc.title")}
          {title("incidents/new", "inc.new")}
          {title("incidents/[id]", "inc.detail")}
          {title("assistant/index", "ai.title")}
          {title("assistant/[id]", "ai.title")}
          {title("vip/index", "vip.title")}
          {title("settings/index", "set.title")}
          {title("organization-applications", "orgApplications.title")}
          {title("organization-applications/[id]", "orgApplications.detail")}
          {title("settings/edit-profile", "set.editProfile")}
          {title("settings/emergency-details", "set.emergencyDetails")}
          {title("settings/privacy", "set.privacy")}
          {title("settings/devices", "set.devices")}
          {title("support/index", "sup.title")}
          {title("support/new", "sup.new")}
          {title("support/[id]", "sup.detail")}
          {title("safety/device-alerts", "dev.title")}
          {title("safety/push", "push.title")}
          <Stack.Screen
            name="safety/confirm"
            options={{ title: t("conf.title"), headerBackVisible: false, gestureEnabled: false }}
          />
          {title("safety/protection", "prot.title")}
          {title("safety/org-sharing", "orgShare.title")}
          {title("safety/alerts", "alerts.title")}
          {title("safety/alert/[id]", "alerts.detail")}
        </Stack>
      </SafetyProvider>
    </LocationShareProvider>
  );
}