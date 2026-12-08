import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import type { NotificationPreferences } from "@/api/contracts";
import { Button, Card, ErrorState, Loading, Notice, Screen, SwitchRow, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { describeError } from "@/utils/errors-ui";

// Keys are the notification `type` values created by the backend. Own-emergency alerts cannot be silenced server-side.
const TYPES = [
  "family.invitation",
  "contact.invitation",
  "location.share_started",
  "checkin.reminder",
  "case.update",
  "case.new",
] as const;

export default function Preferences({ showOrg = false }: { showOrg?: boolean }) {
  const { t } = useI18n();
  const q = useApiQuery(["notif-prefs"], () => api.notifications.prefs());

  if (q.isPending || !q.data) {
    return (
      <Screen>
        {q.isError ? (
          <ErrorState message={describeError(q.error, t)} onRetry={() => { void q.refetch(); }} />
        ) : (
          <Loading />
        )}
      </Screen>
    );
  }

  return <PreferencesForm initial={q.data.preferences} showOrg={showOrg} />;
}

function PreferencesForm({ initial, showOrg }: { initial: NotificationPreferences; showOrg: boolean }) {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const [prefs, setPrefs] = useState<NotificationPreferences>(initial);

  const save = useApiMutation((p: NotificationPreferences) => api.notifications.setPrefs(p), {
    invalidate: [["notif-prefs"]],
    onSuccess: () => toast.show(t("common.saved"), "success"),
  });

  const types = TYPES.filter((k) => showOrg || k !== "case.new");
  const enabled = (k: string) => prefs[k]?.enabled ?? true;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("notif.prefs.note")}</Notice>

        <Card>
          {types.map((k) => (
            <SwitchRow
              key={k}
              label={t(`notifType.${k}`)}
              value={enabled(k)}
              onValueChange={(v) =>
                setPrefs({
                  ...prefs,
                  [k]: { enabled: v, channels: prefs[k]?.channels ?? ["push", "in-app"] },
                })
              }
            />
          ))}
        </Card>

        <Button title={t("common.save")} loading={save.isPending} onPress={() => save.mutate(prefs)} />

        <Button
          title={t("push.title")}
          variant="secondary"
          onPress={() => router.push("/(user)/safety/push")}
        />

        <Text variant="caption" color="muted">{t("push.ios.note")}</Text>
      </View>
    </Screen>
  );
}