import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ConfirmDialog, Notice, Screen, Segmented, Text } from "@/components/ui";
import { DateTimeField } from "@/components/forms/DateTimeField";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { formatDateTime } from "@/utils/format";
import { checkInTone, keyOf } from "@/features/shared/status";

export default function CheckInDetail() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const p = useLocalSearchParams<{ id: string; title?: string; state?: string; dueAt?: string; grace?: string }>();

  const [snooze, setSnooze] = useState(15);
  const [due, setDue] = useState(() => (p.dueAt ? new Date(p.dueAt) : new Date()));
  const [confirm, setConfirm] = useState(false);

  const open = ["scheduled", "reminded", "snoozed", "overdue"].includes(p.state ?? "");
  const editable = ["scheduled", "reminded", "snoozed"].includes(p.state ?? "");
  const inv = [["checkins"], ["paged"]];
  const back = () => router.back();

  const complete = useApiMutation(() => api.checkIns.complete(p.id), {
    invalidate: inv,
    onSuccess: () => {
      toast.show(t("chk.completed"), "success");
      back();
    },
  });

  const snz = useApiMutation(() => api.checkIns.snooze(p.id, snooze), {
    invalidate: inv,
    onSuccess: (r) => {
      toast.show(t("chk.snoozed", { n: r.snoozesLeft }), "success");
      back();
    },
  });

  const cancel = useApiMutation(() => api.checkIns.cancel(p.id), { invalidate: inv, onSuccess: back });
  const resched = useApiMutation(() => api.checkIns.update(p.id, { dueAt: due.toISOString() }), { invalidate: inv, onSuccess: back });

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{p.title}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={checkInTone[p.state ?? ""] ?? "neutral"} label={t(keyOf("chkState", p.state ?? "scheduled"))} />
            </View>
            <Text variant="small" color="muted">
              {t("chk.due")}: {formatDateTime(p.dueAt, locale)} · {t("chk.grace")}: {p.grace} {t("unit.min")}
            </Text>
          </View>
        </Card>

        {p.state === "overdue" ? (
          <Notice tone="warning" title={t("chk.missed.title")}>
            {t("chk.missed.body")}
          </Notice>
        ) : null}

        {open ? (
          <View style={{ gap: s.md }}>
            <Button title={t("chk.imSafe")} icon="check" loading={complete.isPending} onPress={() => complete.mutate(undefined)} />

            <View style={{ gap: s.xs }}>
              <Text variant="label">{t("chk.snooze")}</Text>
              <Segmented
                value={String(snooze)}
                onChange={(v) => setSnooze(Number(v))}
                options={[15, 30, 60, 120].map((m) => ({ value: String(m), label: `${m} ${t("unit.min")}` }))}
              />
            </View>

            <Button title={t("chk.snooze")} variant="secondary" loading={snz.isPending} onPress={() => snz.mutate(undefined)} />

            {editable ? (
              <View style={{ gap: s.sm }}>
                <DateTimeField label={t("chk.reschedule")} value={due} onChange={setDue} minimumDate={new Date()} />
                <Button title={t("chk.reschedule")} variant="secondary" loading={resched.isPending} onPress={() => resched.mutate(undefined)} />
              </View>
            ) : null}

            <Button title={t("chk.cancel")} variant="text" onPress={() => setConfirm(true)} />
          </View>
        ) : null}
      </View>

      <ConfirmDialog
        visible={confirm}
        title={t("chk.cancel")}
        message={t("chk.cancel.body")}
        confirmLabel={t("chk.cancel")}
        destructive
        loading={cancel.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => cancel.mutate(undefined)}
      />
    </Screen>
  );
}