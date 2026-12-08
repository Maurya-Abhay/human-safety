import React, { useState } from "react";
import { View } from "react-native";
import { router, type Href } from "expo-router";
import { Badge, Button, Card, ConfirmDialog, ProfilePhoto, Row, Screen, Section, Text, type IconName } from "@/components/ui";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useApiQuery } from "@/hooks/useApi";
import { api } from "@/api/instance";
import type { TKey } from "@/localization/en";

const LINKS: { icon: IconName; title: TKey; href: Href }[] = [
  { icon: "user", title: "set.editProfile", href: "/(user)/settings/edit-profile" },
  { icon: "cross", title: "set.emergencyDetails", href: "/(user)/settings/emergency-details" },
  { icon: "lock", title: "set.privacy", href: "/(user)/settings/privacy" },
  { icon: "bell", title: "notif.prefs", href: "/(user)/notifications/preferences" },
  { icon: "settings", title: "set.title", href: "/(user)/settings" },
  { icon: "shield", title: "set.devices", href: "/(user)/settings/devices" },
  { icon: "star", title: "vip.title", href: "/(user)/vip" },
  { icon: "message", title: "sup.title", href: "/(user)/support" },
];

export default function ProfileTab() {
  const { t } = useI18n();
  const s = useTheme().spacing ?? tokenSpacing;
  const { user, memberships, signOut, chooseWorkspace, setIntent } = useAuth();
  const profile = useApiQuery(["profile"], () => api.profile.get());
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <View style={{ paddingTop: s.sm, gap: s.md }}>
        <Card>
          <View style={{ alignItems: "center", gap: s.xs, paddingVertical: s.xs }}>
            <ProfilePhoto uri={profile.data?.avatarUrl ?? null} label={t("profile.photo")} />
            <Text variant="heading" style={{ textAlign: "center" }}>
              {profile.data?.displayName ?? user?.displayName}
            </Text>
            <Text color="muted" style={{ textAlign: "center" }}>
              {user?.phone}
            </Text>
            {profile.data ? (
              <View style={{ marginTop: s.xxs ?? 4 }}>
                <Badge
                  tone={profile.data.vipActive ? "success" : "neutral"}
                  label={profile.data.vipActive ? t("vip.active") : t("vip.free")}
                />
              </View>
            ) : null}
          </View>
        </Card>

        {memberships.length ? (
          <Section title={t("workspace.org")}>
            <Card>
              {memberships.map((m) => (
                <Row
                  key={m.organizationId}
                  icon="building"
                  title={m.name}
                  subtitle={t(`role.${m.role}`)}
                  onPress={() => {
                    setIntent("organization");
                    chooseWorkspace({ kind: "org", orgId: m.organizationId });
                    router.replace("/");
                  }}
                />
              ))}
            </Card>
          </Section>
        ) : null}

        <Card>
          <Row
            icon="building"
            title={t("orgApplications.title")}
            subtitle={t("orgApplications.body")}
            onPress={() => router.push("/(user)/organization-applications")}
          />
        </Card>

        <Card>
          {LINKS.map((l) => (
            <Row key={l.title} icon={l.icon} title={t(l.title)} onPress={() => router.push(l.href)} />
          ))}
        </Card>

        <Button title={t("common.signOut")} variant="secondary" icon="logout" onPress={() => setConfirm(true)} />
      </View>

      <ConfirmDialog
        visible={confirm}
        title={t("auth.signOut.title")}
        message={t("auth.signOut.body")}
        confirmLabel={t("common.signOut")}
        loading={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setBusy(true);
          await signOut();
        }}
      />
    </Screen>
  );
}