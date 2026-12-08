import React, { useState } from "react";
import { Platform, View } from "react-native";
import * as Linking from "expo-linking";
import { api } from "@/api/instance";
import { Button, Card, Notice, Screen, Text } from "@/components/ui";
import { registerForPush, type PushResult } from "@/notifications/push";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

/** Pre-permission education: the OS prompt only appears after the person taps "Allow notifications". */
export default function PushEducation() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [result, setResult] = useState<PushResult | null>(null);
  const [busy, setBusy] = useState(false);

  const allow = async () => {
    setBusy(true);
    setResult(await registerForPush(true));
    setBusy(false);
  };

  const off = async () => {
    setBusy(true);
    try {
      await api.devices.clearPushToken();
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const tone =
    result === "registered"
      ? "success"
      : result === "unsupported-ios" || result === "permission-denied"
        ? "warning"
        : "info";

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Text variant="heading">{t("push.heading")}</Text>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text>{t("push.body")}</Text>
            <Text variant="small" color="muted">{t("push.neverProof")}</Text>
          </View>
        </Card>
        {Platform.OS === "ios" ? <Notice tone="warning">{t("push.ios.note")}</Notice> : null}
        {result ? <Notice tone={tone}>{t(`push.result.${result}`)}</Notice> : null}
        <Button title={t("push.allow")} onPress={() => void allow()} loading={busy} />
        {result === "permission-denied" ? (
          <Button title={t("perm.openSettings")} variant="secondary" onPress={() => void Linking.openSettings()} />
        ) : null}
        <Button title={t("push.disable")} variant="text" onPress={() => void off()} />
        <Text variant="caption" color="muted">{t("push.inboxFallback")}</Text>
      </View>
    </Screen>
  );
}