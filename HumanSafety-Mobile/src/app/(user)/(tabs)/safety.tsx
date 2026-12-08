import React from "react";
import { Linking, View } from "react-native";
import { router, type Href } from "expo-router";
import { Button, Card, Notice, Row, Screen, type IconName } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { env } from "@/config/env";
import type { TKey } from "@/localization/en";

const ITEMS: { icon: IconName; title: TKey; body: TKey; href: Href }[] = [
  { icon: "alertCircle", title: "sos.title", body: "safety.sos.body", href: "/(user)/sos" },
  { icon: "shield", title: "prot.title", body: "safety.prot.body", href: "/(user)/safety/protection" },
  { icon: "building", title: "orgShare.title", body: "safety.orgShare.body", href: "/(user)/safety/org-sharing" },
  { icon: "bell", title: "alerts.title", body: "safety.alerts.body", href: "/(user)/safety/alerts" },
  { icon: "clock", title: "chk.title", body: "safety.chk.body", href: "/(user)/check-ins" },
  { icon: "mapPin", title: "loc.title", body: "safety.loc.body", href: "/(user)/location" },
  { icon: "heart", title: "contacts.title", body: "safety.contacts.body", href: "/(user)/trusted-contacts" },
  { icon: "user", title: "peerSupport.title", body: "safety.peerSupport.body", href: "/(user)/safety/peer-support" },
  { icon: "wifiOff", title: "offline.title", body: "safety.offline.body", href: "/(user)/safety/offline-emergency" },
  { icon: "check", title: "test.title", body: "safety.test.body", href: "/(user)/safety/test-mode" },
  { icon: "mapPin", title: "places.title", body: "safety.places.body", href: "/(user)/safety/nearby-places" },
  { icon: "building", title: "org.nearby", body: "safety.org.body", href: "/(user)/organizations" },
  { icon: "clipboard", title: "req.title", body: "safety.req.body", href: "/(user)/service-requests" },
  { icon: "file", title: "inc.title", body: "safety.inc.body", href: "/(user)/incidents" },
  { icon: "bot", title: "ai.title", body: "safety.ai.body", href: "/(user)/assistant" },
  { icon: "activity", title: "dev.title", body: "safety.dev.body", href: "/(user)/safety/device-alerts" },
  { icon: "cross", title: "set.emergencyDetails", body: "safety.details.body", href: "/(user)/settings/emergency-details" },
];

export default function Safety() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  return (
    <Screen>
      <View style={{ paddingTop: s.sm, gap: s.md }}>
        <Button
          title={t("sos.callNumber", { n: env.emergencyNumber })}
          variant="secondary"
          icon="phone"
          onPress={() => Linking.openURL(`tel:${env.emergencyNumber}`)}
        />
        <Notice tone="info">{t("disclaimer.notDispatch")}</Notice>
        <Card>
          {ITEMS.map((i) => (
            <Row key={i.title} icon={i.icon} title={t(i.title)} subtitle={t(i.body)} onPress={() => router.push(i.href)} />
          ))}
        </Card>
      </View>
    </Screen>
  );
}