import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, Chip, ChipRow, Notice, Row } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";
import { checkInTone, keyOf } from "@/features/shared/status";

const FILTERS = ["", "scheduled", "overdue", "completed", "cancelled"] as const;

export default function CheckIns() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const [state, setState] = useState<string>("");
  const q = usePaged(["checkins", state], (cursor) => api.checkIns.list({ state: state || undefined, cursor }));

  return (
    <PagedList
      query={q}
      emptyIcon="clock"
      emptyTitle={t("chk.empty.title")}
      emptyBody={t("chk.empty.body")}
      header={
        <View style={{ paddingTop: s.md, gap: s.sm, marginBottom: s.sm }}>
          <Notice tone="info">{t("chk.note")}</Notice>
          <Button title={t("chk.new")} icon="plus" onPress={() => router.push("/(user)/check-ins/new")} />
          <ChipRow>
            {FILTERS.map((f) => (
              <Chip
                key={f || "all"}
                label={f ? t(keyOf("chkState", f)) : t("notif.all")}
                selected={state === f}
                onPress={() => setState(f)}
              />
            ))}
          </ChipRow>
        </View>
      }
      renderItem={(c) => (
        <Card key={c.id}>
          <Row
            icon="clock"
            title={c.title}
            subtitle={`${t("chk.due")}: ${formatDateTime(c.dueAt, locale)}`}
            badge={<Badge tone={checkInTone[c.state] ?? "neutral"} label={t(keyOf("chkState", c.state))} />}
            onPress={() =>
              router.push({
                pathname: "/(user)/check-ins/[id]",
                params: { id: c.id, title: c.title, state: c.state, dueAt: c.dueAt ?? "", grace: String(c.graceMinutes) },
              })
            }
          />
        </Card>
      )}
    />
  );
}