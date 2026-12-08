import React, { useState } from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import type { TestModeReport } from "@/api/contracts";
import { Badge, Button, Card, Notice, Row, Screen, Section } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { currentPoint, ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { describeError } from "@/utils/errors-ui";

/** Dry run of the SOS setup. The backend route is read-only; nothing is queued, sent or stored. */
export default function TestMode() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [report, setReport] = useState<TestModeReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const permission = await ensureForegroundPermission();
      const point = permission === "granted" ? await currentPoint() : null;
      setReport(await api.emergencyTest.run(point !== null));
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info" title="TEST">{t("test.banner")}</Notice>
        <Button title={t("test.run")} icon="check" loading={busy} onPress={() => void run()} />
        {error ? <Notice tone="danger">{error}</Notice> : null}
        {report ? (
          <Section title={report.summary}>
            <View style={{ gap: s.sm }}>
              <Card>
                {report.steps.map((step) => (
                  <Row
                    key={step.key}
                    icon={step.ok ? "check" : "alert"}
                    title={step.label}
                    subtitle={step.detail}
                    badge={
                      <Badge
                        tone={step.ok ? "success" : "warning"}
                        label={step.ok ? t("test.ready") : t("test.attention")}
                      />
                    }
                  />
                ))}
              </Card>
              <Notice tone="success">{report.notice}</Notice>
            </View>
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}