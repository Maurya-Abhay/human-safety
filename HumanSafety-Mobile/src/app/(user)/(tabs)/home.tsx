import React, { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Location from "expo-location";
import { api } from "@/api/instance";
import { isApiError } from "@/api/errors";
import { Badge, Button, Card, EmptyState, Icon, Loading, Notice, ProfilePhoto, Row, Screen, Section, Stat, Text } from "@/components/ui";
import { Gradient } from "@/components/ui/Gradient";
import { useApiQuery } from "@/hooks/useApi";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useLocationShare } from "@/providers/LocationShareProvider";
import { currentPoint, ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";
import { checkInTone, emergencyTone, keyOf } from "@/features/shared/status";
import { env } from "@/config/env";
import { useSafety } from "@/safety/SafetyProvider";

export default function Home() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { colors, font: themeFont, radius: themeRadius, spacing: themeSpacing } = useTheme();
  const f = themeFont ?? tokenFont;
  const r = themeRadius ?? tokenRadius;
  const s = themeSpacing ?? tokenSpacing;
  const insets = useSafeAreaInsets();

  const share = useLocationShare();
  const safety = useSafety();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const profile = useApiQuery(["profile"], () => api.profile.get());
  const unread = useApiQuery(["unread"], () => api.notifications.unread(), { refetchInterval: 60_000 });
  const incoming = useApiQuery(["incoming-alerts", "home"], () => api.emergencies.incoming(), { refetchInterval: 20_000 });
  const active = useApiQuery(
    ["emergency", "current"],
    async () => {
      try {
        return await api.emergencies.get("current");
      } catch (e) {
        if (isApiError(e) && e.kind === "notFound") return null;
        throw e;
      }
    },
    { refetchInterval: 20_000 }
  );
  const checkIns = useApiQuery(["checkins", "home"], () => api.checkIns.list({}));
  const contacts = useApiQuery(["contacts", "home"], () => api.contacts.list());
  const shares = useApiQuery(["shares", "home"], () => api.location.list());
  const recent = useApiQuery(["emergencies", "recent"], () => api.emergencies.list());
  const nearby = useApiQuery(
    ["nearby", coords?.lat, coords?.lng],
    () => api.organizations.nearby({ lat: coords!.lat, lng: coords!.lng }),
    { enabled: !!coords }
  );

  // Location is only read when permission was ALREADY granted; Home never triggers the OS prompt by itself.
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then(async (p) => {
        if (p.granted) {
          const pt = await currentPoint();
          if (pt) setCoords({ lat: pt.lat, lng: pt.lng });
        }
      })
      .catch(() => undefined);
  }, []);

  const liveShare = shares.data?.items.find(
    (sh) => sh.state === "active" && sh.expiresAt && new Date(sh.expiresAt) > new Date()
  );

  // Re-attach streaming to a share the user started earlier (foreground only).
  useEffect(() => {
    if (liveShare && !share.activeShareId) {
      Location.getForegroundPermissionsAsync()
        .then((p) => {
          if (p.granted) share.attach(liveShare.id);
        })
        .catch(() => undefined);
    }
  }, [liveShare, share]);

  const activeIncoming =
    incoming.data?.items.filter((a) => (a.state === "active" || a.state === "created") && !a.myResponse) ?? [];
  const nextCheckIn = checkIns.data?.items
    .filter((c) => ["scheduled", "reminded", "snoozed", "overdue"].includes(c.state))
    .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""))[0];
  const activeContacts = contacts.data?.items.filter((c) => c.state === "active" && c.consent).length ?? 0;
  const displayName = profile.data?.displayName || user?.displayName;

  const enableLocation = async () => {
    if ((await ensureForegroundPermission()) === "granted") {
      const pt = await currentPoint();
      if (pt) setCoords({ lat: pt.lat, lng: pt.lng });
    }
  };

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: s.sm,
            paddingTop: insets.top + s.sm,
            paddingBottom: s.md,
            paddingHorizontal: s.lg,
            backgroundColor: colors.bg,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <View style={{ flex: 1, gap: s.xxs ?? 2 }}>
            <Text variant="small" color="muted">{t("home.greeting")}</Text>
            <Text variant="heading" numberOfLines={1}>{displayName}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("notif.title")}
            onPress={() => router.push("/(user)/notifications")}
            style={({ pressed }) => ({
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Icon name="bell" size={20} color={colors.text} />
            {unread.data?.unread ? (
              <View
                style={{
                  position: "absolute",
                  top: 11,
                  right: 12,
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: colors.sosStart,
                  borderWidth: 1.5,
                  borderColor: colors.surface,
                }}
              />
            ) : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("tab.profile")}
            onPress={() => router.push("/(user)/(tabs)/profile")}
            style={({ pressed }) => ({
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: colors.primarySoft,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.85 : 1,
            })}
          >
            {profile.data?.avatarUrl ? (
              <ProfilePhoto uri={profile.data.avatarUrl} label={t("tab.profile")} size={46} />
            ) : (
              <Text style={{ fontFamily: f.xb, color: colors.accent, fontSize: 15 }}>
                {(displayName ?? "?").trim().charAt(0).toUpperCase()}
              </Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: s.lg,
            paddingBottom: insets.bottom + s.xxl,
            gap: s.md,
          }}
        >
          {/* Primary SOS CTA */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("home.sos.cta")}
            accessibilityHint={t("home.sos.hint")}
            onPress={() => router.push("/(user)/sos")}
            style={({ pressed }) => ({
              minHeight: 84,
              borderRadius: r.lg,
              overflow: "hidden",
              flexDirection: "row",
              alignItems: "center",
              gap: s.md,
              paddingHorizontal: s.lg,
              opacity: pressed ? 0.9 : 1,
              borderWidth: 1,
              borderColor: colors.sosStart,
            })}
          >
            <Gradient from={colors.sosStart} to={colors.sosEnd} />
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: r.md,
                backgroundColor: colors.overlay,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="alertCircle" size={25} color={colors.textOnPrimary} />
            </View>
            <View style={{ flex: 1, gap: s.xxs ?? 2 }}>
              <Text style={{ fontFamily: f.xb, fontSize: 22, color: colors.textOnPrimary }}>SOS</Text>
              <Text variant="caption" style={{ color: colors.textOnPrimary }}>{t("home.sos.sub")}</Text>
            </View>
            <Icon name="chevronRight" size={20} color={colors.textOnPrimary} />
          </Pressable>

          {/* Active SOS & Incoming Alerts */}
          {active.data ? (
            <Card
              onPress={() => router.push({ pathname: "/(user)/sos/[id]", params: { id: active.data!.id } })}
              accessibilityLabel={t("home.activeSos")}
              style={{ borderColor: colors.danger }}
            >
              <View style={{ gap: s.xs }}>
                <View style={{ flexDirection: "row", gap: s.sm, alignItems: "center" }}>
                  <Icon name="alertCircle" color={colors.danger} />
                  <Text variant="title" color="danger">{t("home.activeSos")}</Text>
                </View>
                <Text color="muted">
                  {t(keyOf("cat", active.data.category))} · {formatDateTime(active.data.createdAt, locale)}
                </Text>
                <View style={{ alignSelf: "flex-start" }}>
                  <Badge tone={emergencyTone[active.data.state] ?? "neutral"} label={t(keyOf("emState", active.data.state))} />
                </View>
              </View>
            </Card>
          ) : null}

          {safety.pendingSos > 0 ? (
            <Notice tone="warning" title={t("cd.queued.title")}>{t("cd.queued.body")}</Notice>
          ) : null}

          {activeIncoming.length > 0 ? (
            <Card
              onPress={() =>
                router.push({ pathname: "/(user)/safety/alert/[id]", params: { id: activeIncoming[0]!.emergencyId } })
              }
              accessibilityLabel={t("home.incoming")}
              style={{ borderColor: colors.danger }}
            >
              <View style={{ gap: s.xs }}>
                <View style={{ flexDirection: "row", gap: s.sm, alignItems: "center" }}>
                  <Icon name="bell" color={colors.danger} />
                  <Text variant="title" color="danger">{t("home.incoming")}</Text>
                </View>
                <Text>
                  {t("home.incoming.body", { name: activeIncoming[0]!.ownerName, n: activeIncoming.length })}
                </Text>
              </View>
            </Card>
          ) : null}

          {/* Emergency Call & Safe Status */}
          <Button
            title={t("sos.callNumber", { n: env.emergencyNumber })}
            variant="secondary"
            icon="phone"
            onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
          />

          {!active.data && activeIncoming.length === 0 ? (
            <Notice tone="success" title={t("home.safe.title")}>{t("home.safe.body")}</Notice>
          ) : null}

          {/* Protection & Safety Shortcuts */}
          <Card>
            <Row
              icon="shield"
              title={t("prot.title")}
              subtitle={
                safety.prefs
                  ? t(safety.protection === "on" ? "home.prot.on" : "home.prot.summary", {
                      crash: safety.prefs.crashDetectionEnabled ? t("common.on") : t("common.off"),
                      vol: safety.prefs.hardwareTriggerEnabled ? t("common.on") : t("common.off"),
                    })
                  : t("common.loading")
              }
              onPress={() => router.push("/(user)/safety/protection")}
            />
            <Row
              icon="shield"
              title={t("tab.safety")}
              onPress={() => router.push("/(user)/(tabs)/safety")}
            />
          </Card>

          {safety.protection === "on" ? (
            <Card>
              <View style={{ gap: s.xs }}>
                <Text variant="title">{t("home.activity.title")}</Text>
                <Text>
                  {safety.activity
                    ? t(`home.activity.${safety.activity.mode}`)
                    : t("home.activity.waiting")}
                </Text>
                {safety.activity ? (
                  <Text variant="small" color="muted">
                    {t("home.activity.location", {
                      lat: safety.activity.latitude.toFixed(5),
                      lng: safety.activity.longitude.toFixed(5),
                    })}
                  </Text>
                ) : null}
                {safety.activity?.speedKmh != null ? (
                  <Text variant="small" color="muted">
                    {t("home.activity.speed", { speed: safety.activity.speedKmh })}
                  </Text>
                ) : null}
                {safety.activitySyncStatus !== "idle" ? (
                  <Text variant="small" color={safety.activitySyncStatus === "failed" ? "danger" : "muted"}>
                    {t(`home.activity.sync.${safety.activitySyncStatus}`)}
                  </Text>
                ) : null}
              </View>
            </Card>
          ) : null}

          {/* Next Check-In */}
          <Section title={t("home.checkin")}>
            {checkIns.isPending ? (
              <Loading />
            ) : nextCheckIn ? (
              <Card
                onPress={() => router.push({ pathname: "/(user)/check-ins/[id]", params: { id: nextCheckIn.id } })}
                accessibilityLabel={nextCheckIn.title}
              >
                <Row
                  title={nextCheckIn.title}
                  subtitle={`${t("chk.due")}: ${formatDateTime(nextCheckIn.dueAt, locale)}`}
                  icon="clock"
                  badge={
                    <Badge
                      tone={checkInTone[nextCheckIn.state] ?? "neutral"}
                      label={t(keyOf("chkState", nextCheckIn.state))}
                    />
                  }
                />
              </Card>
            ) : (
              <Card>
                <EmptyState
                  icon="clock"
                  title={t("home.checkin.empty")}
                  action={
                    <Button
                      title={t("chk.new")}
                      variant="secondary"
                      onPress={() => router.push("/(user)/check-ins/new")}
                    />
                  }
                />
              </Card>
            )}
          </Section>

          {/* Quick Stats & Notices */}
          <View style={{ flexDirection: "row", gap: s.sm }}>
            <Stat label={t("home.contacts")} value={contacts.isPending ? "…" : activeContacts} />
            <Stat
              label={t("home.sharing")}
              value={shares.isPending ? "…" : liveShare ? t("home.sharing.on") : t("home.sharing.off")}
            />
            <Stat
              label={t("home.nearbyShort")}
              value={!coords ? "–" : nearby.isPending ? "…" : nearby.data?.items.length ?? 0}
            />
          </View>

          {share.activeShareId ? (
            <Notice tone="info">
              {share.status === "sending" ? t("loc.status.sending") : t(keyOf("trk", share.status))}
            </Notice>
          ) : null}

          {!contacts.isPending && activeContacts === 0 ? (
            <Notice tone="warning" title={t("home.noContacts.title")}>{t("home.noContacts.body")}</Notice>
          ) : null}

          {/* Nearby Help */}
          <Section
            title={t("home.nearby")}
            action={
              <Button
                title={t("common.seeAll")}
                variant="text"
                onPress={() => router.push("/(user)/organizations")}
              />
            }
          >
            {!coords ? (
              <Card>
                <View style={{ gap: s.sm }}>
                  <Text variant="small" color="muted">{t("home.nearby.needLocation")}</Text>
                  <Button
                    title={t("perm.enableLocation")}
                    variant="secondary"
                    onPress={() => void enableLocation()}
                  />
                </View>
              </Card>
            ) : nearby.isPending ? (
              <Loading />
            ) : nearby.data?.items.length ? (
              <Card>
                {nearby.data.items.slice(0, 3).map((o) => (
                  <Row
                    key={o.id}
                    title={o.name}
                    subtitle={
                      o.distanceKm !== undefined
                        ? `${o.distanceKm} km · ${t(`orgType.${o.orgType}`)}`
                        : t(`orgType.${o.orgType}`)
                    }
                    icon="building"
                    onPress={() => router.push({ pathname: "/(user)/organizations/[id]", params: { id: o.id } })}
                  />
                ))}
              </Card>
            ) : (
              <Card>
                <EmptyState icon="building" title={t("org.none")} />
              </Card>
            )}
          </Section>

          {/* Recent SOS */}
          <Section title={t("home.recent")}>
            {recent.data?.items.length ? (
              <Card>
                {recent.data.items.slice(0, 3).map((e) => (
                  <Row
                    key={e.id}
                    title={t(keyOf("cat", e.category))}
                    subtitle={formatDateTime(e.createdAt, locale)}
                    icon="alertCircle"
                    badge={<Badge tone={emergencyTone[e.state] ?? "neutral"} label={t(keyOf("emState", e.state))} />}
                    onPress={() => router.push({ pathname: "/(user)/sos/[id]", params: { id: e.id } })}
                  />
                ))}
              </Card>
            ) : (
              <Card>
                <EmptyState icon="activity" title={t("home.recent.empty")} />
              </Card>
            )}
          </Section>
        </ScrollView>
      </View>
    </Screen>
  );
}