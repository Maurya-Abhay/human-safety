import React, { useEffect, useRef, useState } from "react";
import { Animated, Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Button, Card, Notice, Row, Screen, Text, type IconName } from "@/components/ui";
import { Gradient } from "@/components/ui/Gradient";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";
import { useSafety } from "@/safety/SafetyProvider";
import { env } from "@/config/env";
import type { EmergencyCategory } from "@/api/contracts";

const CATS: { id: EmergencyCategory; icon: IconName }[] = [
  { id: "medical", icon: "cross" },
  { id: "accident", icon: "alert" },
  { id: "personal-safety", icon: "shield" },
  { id: "family", icon: "users" },
  { id: "vehicle", icon: "truck" },
  { id: "unsafe", icon: "alertCircle" },
  { id: "other", icon: "more" },
];
const HOLD_MS = 1200;

/** Hold the big button for a moment to start the SOS countdown. A category row starts it with that category. */
export default function SosHome() {
  const { t } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const { prefs, startSos } = useSafety();

  const [progress] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const press = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    Animated.timing(progress, { toValue: 1, duration: HOLD_MS, useNativeDriver: false }).start();
    timer.current = setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      progress.setValue(0);
      startSos("personal-safety", "manual");
    }, HOLD_MS);
  };

  const release = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };

  const fill = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  const orgCount = prefs?.autoShareEnabled ? prefs.organizations.length : 0;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="danger" title={t("sos.danger.title")}>{t("sos.danger.body")}</Notice>

        <Button
          title={t("sos.callNumber", { n: env.emergencyNumber })}
          variant="destructive"
          icon="phone"
          onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
        />

        <View style={{ alignItems: "center", gap: s.md, paddingVertical: s.sm }}>
          <View
            style={{
              width: 236,
              height: 236,
              borderRadius: 118,
              backgroundColor: colors.dangerSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 210,
                height: 210,
                borderRadius: 105,
                backgroundColor: colors.dangerSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Pressable
                onPressIn={press}
                onPressOut={release}
                accessibilityRole="button"
                accessibilityLabel={t("sosHold.label")}
                accessibilityHint={t("sosHold.hint")}
                style={{
                  width: 184,
                  height: 184,
                  borderRadius: 92,
                  overflow: "hidden",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2,
                }}
              >
                <Gradient from={colors.sosStart} to={colors.sosEnd} />
                <Animated.View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: fill,
                    backgroundColor: colors.overlay,
                  }}
                />
                <Text style={{ fontFamily: f.xb, fontSize: 44, lineHeight: 50, color: colors.textOnPrimary }}>
                  SOS
                </Text>
                <Text
                  style={{
                    fontFamily: f.xb,
                    fontSize: 11,
                    letterSpacing: 1.6,
                    color: colors.textOnPrimary,
                  }}
                >
                  {t("sosHold.title").toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </View>
          <Text variant="small" color="muted" style={{ textAlign: "center", maxWidth: 300 }}>
            {t("sosHold.sub")}
          </Text>
        </View>

        <Card>
          <View style={{ gap: s.sm }}>
            <Text variant="small" color="muted">{t("sosHold.sharedWith")}</Text>
            <Text>{orgCount > 0 ? t("sosHold.orgs", { n: orgCount }) : t("sosHold.noOrgs")}</Text>
            <View style={{ flexDirection: "row", gap: s.sm }}>
              <Button
                title={t("sosHold.settings")}
                variant="secondary"
                onPress={() => router.push("/(user)/safety/protection")}
              />
              <Button
                title={t("sosHold.orgSettings")}
                variant="secondary"
                onPress={() => router.push("/(user)/safety/org-sharing")}
              />
            </View>
          </View>
        </Card>

        <View style={{ gap: s.sm }}>
          <Text variant="title">{t("sos.pickCategory")}</Text>
          <Card>
            {CATS.map((c) => (
              <Row key={c.id} icon={c.icon} title={t(`cat.${c.id}`)} onPress={() => startSos(c.id, "manual")} />
            ))}
          </Card>
        </View>

        <Button
          title={t("sosHold.withNote")}
          variant="text"
          onPress={() => router.push({ pathname: "/(user)/sos/review", params: { category: "other" } })}
        />
      </View>
    </Screen>
  );
}