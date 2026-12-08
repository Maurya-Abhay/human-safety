import React, { useState } from "react";
import { router, type Href } from "expo-router";
import { Badge, Button, Card, ConfirmDialog, Notice, Row, Screen, Text } from "@/components/ui";
import type { IconName } from "@/components/ui";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useOrg } from "@/features/org/useOrg";
import type { TKey } from "@/localization/en";

const LINKS: { icon: IconName; title: TKey; href: Href }[] = [
  { icon: "building", title: "orgp.title", href: "/(organization)/organization-profile" },
  { icon: "bell", title: "notif.title", href: "/(organization)/notifications" },
  { icon: "settings", title: "notif.prefs", href: "/(organization)/notifications/preferences" },
  { icon: "shield", title: "set.devices", href: "/(organization)/settings/devices" },
  { icon: "globe", title: "set.title", href: "/(organization)/settings" },
  { icon: "message", title: "sup.title", href: "/(organization)/support" },
];

export default function OrgAccount() {
  const { t } = useI18n();
  const { user, signOut, chooseWorkspace, setIntent, memberships } = useAuth();
  const { membership } = useOrg();
  const [confirm, setConfirm] = useState(false);
  return (
    <Screen>
      <Card>
        <Text variant="heading">{user?.displayName}</Text><Text color="muted">{user?.phone}</Text>
        {membership ? <><Text variant="bodyStrong">{membership.name}</Text><Badge tone={membership.verified ? "success" : "warning"} label={`${t(`role.${membership.role}`)} · ${membership.verified ? t("org.verified") : t("org.notVerified")}`} /></> : null}
      </Card>
      <Notice tone="neutral">{t("org.verification.web")}</Notice>
      <Card>{LINKS.map((l) => <Row key={l.title} icon={l.icon} title={t(l.title)} onPress={() => router.push(l.href)} />)}</Card>
      {memberships.length > 1 ? <Button title={t("workspace.switchOrg")} variant="secondary" onPress={() => { chooseWorkspace({ kind: "user" }); setIntent("organization"); router.replace("/workspace"); }} /> : null}
      <Button title={t("workspace.personal")} variant="secondary" onPress={() => { setIntent("user"); chooseWorkspace({ kind: "user" }); router.replace("/"); }} />
      <Button title={t("common.signOut")} variant="secondary" icon="logout" onPress={() => setConfirm(true)} />
      <ConfirmDialog visible={confirm} title={t("auth.signOut.title")} message={t("auth.signOut.body")} confirmLabel={t("common.signOut")} onCancel={() => setConfirm(false)} onConfirm={signOut} />
    </Screen>
  );
}
