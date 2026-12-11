import React, { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import type { ConsentType, SosPreferencesInput } from "@/api/contracts";
import { Badge, Button, Card, ErrorState, Loading, Notice, Screen, Section, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { startAlarm, stopAlarm } from "@/safety/alarm";
import { useSafety } from "@/safety/SafetyProvider";
import { env } from "@/config/env";

function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  gap,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix: string;
  gap: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={{ gap: gap / 2 }}>
      <Text variant="label">{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap }}>
        <Button title="−" variant="secondary" disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
        <Text variant="title">{value} {suffix}</Text>
        <Button title="+" variant="secondary" disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
      </View>
    </View>
  );
}

/** One place for every phone-side safety feature: hardware SOS, crash/fall detection, automatic alerts, protection mode. */
export default function Protection() {
  const { t } = useI18n();
  const s = useTheme().spacing ?? tokenSpacing;
  const { prefs, prefsLoading, refreshPrefs, protection, setProtection } = useSafety();

  const [message, setMessage] = useState<string | null>(null);
  const [custom, setCustom] = useState<string | null>(null);

  const save = useApiMutation((b: SosPreferencesInput) => api.sos.savePreferences(b), {
    invalidate: [["sos-prefs"]],
    onSuccess: () => refreshPrefs(),
  });
  const recordConsent = useApiMutation(
    (v: { type: ConsentType; granted: boolean }) => api.privacy.record({ type: v.type, granted: v.granted, version: env.consentVersion }),
    { invalidate: [["sos-prefs"], ["consents"]], onSuccess: () => refreshPrefs() }
  );
  const voiceConsent = useApiMutation(
    (granted: boolean) => api.privacy.record({ type: "voice-emergency-calls", granted, version: env.consentVersion }),
    { invalidate: [["sos-prefs"], ["consents"]], onSuccess: () => refreshPrefs() }
  );

  if (prefsLoading || !prefs) {
    return <Screen>{prefsLoading ? <Loading /> : <ErrorState message={t("err.unknown")} onRetry={refreshPrefs} />}</Screen>;
  }

  const vip = prefs.entitlements.tier === "vip";

  /** Turning on detection needs `device-events` consent first. */
  const toggleDetection = async (field: "crashDetectionEnabled" | "fallDetectionEnabled", on: boolean) => {
    if (on) {
      if (!prefs.consents.deviceEvents) await recordConsent.mutateAsync({ type: "device-events", granted: true });
      if ((await ensureForegroundPermission()) !== "granted") setMessage(t("perm.location.denied"));
    }
    save.mutate({ [field]: on });
  };

  const toggleAuto = async (on: boolean) => {
    await recordConsent.mutateAsync({ type: "auto-sos", granted: on });
    if (on && !prefs.consents.deviceEvents) await recordConsent.mutateAsync({ type: "device-events", granted: true });
  };

  const toggleProtection = async (on: boolean) => {
    const r = await setProtection(on);
    setMessage(r === "permission-denied" ? t("perm.location.denied") : r === "failed" ? t("prot.failed") : null);
  };

  const testAlarm = async () => {
    await startAlarm();
    Alert.alert(t("prot.test.title"), t("prot.test.body"), [{ text: t("common.close"), onPress: () => stopAlarm() }], {
      onDismiss: () => stopAlarm(),
    });
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("prot.intro")} {t("prot.activity.privacy")}</Notice>
        {message ? <Notice tone="warning">{message}</Notice> : null}

        <Section title={t("prot.hw.title")}>
          <View style={{ gap: s.xs }}>
            <Card>
              <SwitchRow label={t("prot.volume")} hint={t("prot.volume.hint")} value={prefs.hardwareTriggerEnabled} onValueChange={(v) => save.mutate({ hardwareTriggerEnabled: v })} />
              <SwitchRow label={t("prot.shake")} hint={t("prot.shake.hint")} value={prefs.shakeSosEnabled} onValueChange={(v) => save.mutate({ shakeSosEnabled: v })} />
              <SwitchRow label={t("prot.shareLocation")} hint={t("prot.shareLocation.hint")} value={prefs.shareLocationWithSos} onValueChange={(v) => save.mutate({ shareLocationWithSos: v })} />
              <Stepper label={t("prot.countdown")} value={prefs.sosCountdownSeconds} min={3} max={30} suffix={t("unit.seconds")} gap={s.sm} onChange={(v) => save.mutate({ sosCountdownSeconds: v })} />
              <Button title={t("prot.test")} variant="secondary" icon="bell" onPress={() => void testAlarm().catch(() => undefined)} />
            </Card>
            <Text variant="caption" color="muted">{t("prot.hw.note")}</Text>
          </View>
        </Section>

        <Section title={t("prot.detect.title")}>
          <View style={{ gap: s.sm }}>
            <Card>
              <SwitchRow label={t("prot.crash")} hint={t("prot.crash.hint")} value={prefs.crashDetectionEnabled} onValueChange={(v) => void toggleDetection("crashDetectionEnabled", v).catch(() => undefined)} />
              <SwitchRow label={t("prot.fall")} hint={t("prot.fall.hint")} value={prefs.fallDetectionEnabled} onValueChange={(v) => void toggleDetection("fallDetectionEnabled", v).catch(() => undefined)} />
            </Card>
            <Card>
              <View style={{ flexDirection: "row", gap: s.sm, alignItems: "center" }}>
                <Text variant="title">{t("prot.auto.title")}</Text>
                <Badge tone={prefs.consents.autoSos ? "success" : "neutral"} label={prefs.consents.autoSos ? t("common.on") : t("common.off")} />
              </View>
              <Text variant="small" color="muted">{t("prot.auto.body")}</Text>
              <SwitchRow label={t("prot.auto.switch")} value={prefs.consents.autoSos} onValueChange={(v) => void toggleAuto(v).catch(() => undefined)} />
              {prefs.consents.autoSos ? (
                <Stepper label={t("prot.auto.countdown")} value={prefs.autoSosCountdownSeconds} min={10} max={60} step={5} suffix={t("unit.seconds")} gap={s.sm} onChange={(v) => save.mutate({ autoSosCountdownSeconds: v })} />
              ) : (
                <Notice tone="warning">{t("prot.auto.off")}</Notice>
              )}
            </Card>
            <Text variant="caption" color="muted">{t("prot.detect.note")}</Text>
          </View>
        </Section>

        <Section title={t("prot.mode.title")}>
          <View style={{ gap: s.xs }}>
            <Card>
              <SwitchRow label={t("prot.mode.switch")} hint={t("prot.mode.hint")} value={protection === "on"} onValueChange={(v) => void toggleProtection(v).catch(() => undefined)} />
              {protection === "permission-needed" ? <Notice tone="warning">{t("prot.mode.needPerm")}</Notice> : null}
            </Card>
            <Text variant="caption" color="muted">{t("prot.mode.note")}</Text>
          </View>
        </Section>

        <Section title={t("prot.voice.title")}>
          <Card>
            <Text variant="small" color="muted">{t("prot.voice.body")}</Text>
            {!prefs.voiceCallsConfigured ? <Notice tone="warning">{t("prot.voice.unavailable")}</Notice> : null}
            <SwitchRow label={t("prot.voice.consent")} hint={t("prot.voice.consent.hint")} value={prefs.consents.voiceEmergencyCalls} disabled={voiceConsent.isPending} onValueChange={(v) => voiceConsent.mutate(v)} />
            <SwitchRow label={t("prot.voice.enabled")} hint={t("prot.voice.enabled.hint")} value={prefs.voiceAlertsEnabled} disabled={!prefs.consents.voiceEmergencyCalls || !prefs.voiceCallsConfigured || save.isPending} onValueChange={(v) => save.mutate({ voiceAlertsEnabled: v })} />
          </Card>
        </Section>

        <Section title={t("prot.orgs.title")}>
          <Card>
            <Text variant="small" color="muted">{t("prot.orgs.body")}</Text>
            <Button title={t("prot.orgs.open")} variant="secondary" icon="building" onPress={() => router.push("/(user)/safety/org-sharing")} />
          </Card>
        </Section>

        <Section title={t("prot.custom.title")}>
          <Card>
            <View style={{ flexDirection: "row", gap: s.sm, alignItems: "center" }}>
              <Text variant="small" color="muted" style={{ flex: 1 }}>{t("prot.custom.body")}</Text>
              <Badge tone="info" label="VIP" />
            </View>
            {vip ? (
              <>
                <TextField label={t("prot.custom.field")} value={custom ?? prefs.customMessage ?? ""} onChangeText={setCustom} maxLength={140} multiline />
                <Button title={t("common.save")} variant="secondary" loading={save.isPending} onPress={() => save.mutate({ customMessage: (custom ?? prefs.customMessage ?? "").trim() || null })} />
              </>
            ) : (
              <Button title={t("vip.see")} variant="secondary" icon="star" onPress={() => router.push("/(user)/vip")} />
            )}
          </Card>
        </Section>
      </View>
    </Screen>
  );
}