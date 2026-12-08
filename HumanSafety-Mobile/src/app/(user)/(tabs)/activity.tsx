import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { router, type Href } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Card, Chip, ChipRow, EmptyState, Loading, Row, Screen, type IconName } from "@/components/ui";
import { NotificationList } from "@/features/notifications/NotificationList";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";
import { checkInTone, emergencyTone, keyOf, requestTone } from "@/features/shared/status";

type Tab = "all" | "notifications";
interface Entry {
  id: string;
  at: string;
  title: string;
  subtitle: string;
  icon: IconName;
  tone: "neutral" | "success" | "warning" | "danger" | "info";
  badge: string;
  href: Href;
}

export default function ActivityTab() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const [tab, setTab] = useState<Tab>("all");

  const em = useApiQuery(["emergencies", "recent"], () => api.emergencies.list());
  const ck = useApiQuery(["checkins", "home"], () => api.checkIns.list({}));
  const rq = useApiQuery(["requests", "recent"], () => api.organizations.requests());

  const entries = useMemo<Entry[]>(
    () =>
      [
        ...(em.data?.items ?? []).map(
          (e): Entry => ({
            id: `e${e.id}`,
            at: e.createdAt,
            title: t(keyOf("cat", e.category)),
            subtitle: t("act.sos"),
            icon: "alertCircle",
            tone: emergencyTone[e.state] ?? "neutral",
            badge: t(keyOf("emState", e.state)),
            href: { pathname: "/(user)/sos/[id]", params: { id: e.id } },
          })
        ),
        ...(ck.data?.items ?? []).map(
          (c): Entry => ({
            id: `c${c.id}`,
            at: c.dueAt ?? "",
            title: c.title,
            subtitle: t("act.checkin"),
            icon: "clock",
            tone: checkInTone[c.state] ?? "neutral",
            badge: t(keyOf("chkState", c.state)),
            href: { pathname: "/(user)/check-ins/[id]", params: { id: c.id } },
          })
        ),
        ...(rq.data?.items ?? []).map(
          (r): Entry => ({
            id: `r${r.id}`,
            at: r.createdAt ?? "",
            title: r.organizationName ?? t("req.title"),
            subtitle: t("act.request"),
            icon: "clipboard",
            tone: requestTone[r.state] ?? "neutral",
            badge: t(keyOf("reqState", r.state)),
            href: { pathname: "/(user)/service-requests/[id]", params: { id: r.id } },
          })
        ),
      ]
        .filter((x) => x.at)
        .sort((a, b) => b.at.localeCompare(a.at)),
    [em.data, ck.data, rq.data, t]
  );

  return (
    <Screen scroll={tab === "all"} padded={tab === "all"}>
      <View style={{ paddingTop: s.sm, gap: s.md }}>
        <ChipRow>
          <Chip label={t("act.all")} selected={tab === "all"} onPress={() => setTab("all")} />
          <Chip label={t("notif.title")} selected={tab === "notifications"} onPress={() => setTab("notifications")} />
          <Chip label={t("sos.history")} selected={false} onPress={() => router.push("/(user)/sos/history")} />
          <Chip label={t("chk.title")} selected={false} onPress={() => router.push("/(user)/check-ins")} />
          <Chip label={t("req.title")} selected={false} onPress={() => router.push("/(user)/service-requests")} />
        </ChipRow>

        {tab === "notifications" ? (
          <NotificationList base="/(user)" />
        ) : em.isPending && ck.isPending ? (
          <Loading />
        ) : entries.length === 0 ? (
          <EmptyState icon="activity" title={t("act.empty")} />
        ) : (
          <Card>
            {entries.slice(0, 40).map((e) => (
              <Row
                key={e.id}
                icon={e.icon}
                title={e.title}
                subtitle={`${e.subtitle} · ${formatDateTime(e.at, locale)}`}
                badge={<Badge tone={e.tone} label={e.badge} />}
                onPress={() => router.push(e.href)}
              />
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}