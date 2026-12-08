import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import type { NotificationDto } from "@/api/contracts";
import { Badge, Button, Card, Chip, ChipRow, Text } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { useApiMutation, usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { routeForNotification } from "@/notifications/routing";
import { formatDateTime } from "@/utils/format";

/** Server inbox is the source of truth; a pushed banner never counts as proof of delivery. */
export function NotificationList({ base }: { base: "/(user)" | "/(organization)" }) {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const q = usePaged(["notifications", unreadOnly], (cursor) =>
    api.notifications.list({ cursor, unread: unreadOnly })
  );
  const refresh = [["notifications"], ["unread"]];

  const read = useApiMutation((b: { all: true } | { ids: string[] }) => api.notifications.markRead(b), {
    invalidate: refresh,
    silent: true,
  });
  const remove = useApiMutation((id: string) => api.notifications.remove(id), { invalidate: refresh });

  const workspace = base === "/(user)" ? "user" : "org";

  const tap = (n: NotificationDto) => {
    setOpen(open === n.id ? null : n.id);
    if (!n.read) read.mutate({ ids: [n.id] });
  };

  return (
    <PagedList
      query={q}
      emptyIcon="bell"
      emptyTitle={t("notif.empty")}
      header={
        <View style={{ paddingTop: s.md, gap: s.sm, marginBottom: s.sm }}>
          <ChipRow>
            <Chip label={t("notif.all")} selected={!unreadOnly} onPress={() => setUnreadOnly(false)} />
            <Chip label={t("notif.unread")} selected={unreadOnly} onPress={() => setUnreadOnly(true)} />
          </ChipRow>
          <View style={{ alignSelf: "flex-start" }}>
            <Button title={t("notif.markAll")} variant="text" onPress={() => read.mutate({ all: true })} />
          </View>
        </View>
      }
      renderItem={(n) => {
        const target = routeForNotification(n.type, n.data, workspace);
        const specific = target && !target.pathname.endsWith("/notifications");
        return (
          <Card key={n.id} onPress={() => tap(n)} accessibilityLabel={n.title}>
            <View style={{ gap: s.xs }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: s.sm }}>
                <Text variant="bodyStrong" style={{ flex: 1 }}>{n.title}</Text>
                {!n.read ? <Badge tone="info" label={t("notif.new")} /> : null}
              </View>
              <Text variant="small" color="muted">{formatDateTime(n.createdAt, locale)}</Text>
              {open === n.id ? (
                <View style={{ gap: s.sm, paddingTop: s.xs }}>
                  <Text>{n.body}</Text>
                  <View style={{ flexDirection: "row", gap: s.sm, flexWrap: "wrap" }}>
                    {specific ? (
                      <Button
                        title={t("notif.open")}
                        variant="secondary"
                        onPress={() => router.push(target as Parameters<typeof router.push>[0])}
                      />
                    ) : null}
                    <Button title={t("common.delete")} variant="text" onPress={() => remove.mutate(n.id)} />
                  </View>
                </View>
              ) : (
                <Text numberOfLines={2} color="muted">{n.body}</Text>
              )}
            </View>
          </Card>
        );
      }}
    />
  );
}