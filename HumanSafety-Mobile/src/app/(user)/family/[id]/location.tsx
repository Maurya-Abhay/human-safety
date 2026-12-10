import React, { useCallback, useState } from "react";
import { AppState, Linking, View } from "react-native";
import * as Location from "expo-location";
import { useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import type { Coordinates, SharePrecision } from "@/api/contracts";
import { Badge, Button, Card, Loading, Notice, Row, Screen, Section, Segmented, Text } from "@/components/ui";
import { LocationMap } from "@/components/ui/LocationMap";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission, useForegroundTracker } from "@/permissions/useForegroundTracker";
import { useToast } from "@/providers/ToastProvider";
import { env } from "@/config/env";
import { formatDateTime } from "@/utils/format";

const DURATIONS = [15, 30, 60, 240];

export default function FamilyLocation() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();
  const familyId = id;

  const family = useApiQuery(["family", familyId], () => api.families.get(familyId));
  const members = useApiQuery(["family", familyId, "members"], () => api.families.members(familyId));
  const consents = useApiQuery(["consents"], () => api.privacy.consents());
  const shares = useApiQuery(["family", familyId, "location-shares"], () => api.families.locationShares(familyId), { refetchInterval: 30_000 });
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const incoming = useApiQuery(["family", familyId, "locations"], () => api.families.locations(familyId), {
    refetchInterval: trackingId ? 5_000 : 30_000,
  });

  const [picked, setPicked] = useState<string[]>([]);
  const [precision, setPrecision] = useState<SharePrecision>("approximate");
  const [minutes, setMinutes] = useState(60);

  const grant = useApiMutation(
    () => api.privacy.record({ type: "family-location-sharing", version: env.consentVersion, granted: true }),
    { invalidate: [["consents"]] }
  );

  const start = useApiMutation(async () => {
    const permission = await ensureForegroundPermission();
    if (permission !== "granted") {
      throw new Error(
        permission === "blocked"
          ? "Location permission is blocked. Enable foreground location access in device settings."
          : "Foreground location permission is required to share your location."
      );
    }
    const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const recipients = picked.filter((userId) => members.data?.items.some((member) => member.userId === userId && !member.isMe));
    if (recipients.length === 0) throw new Error("Choose at least one active family member.");

    return api.families.createLocationShare(familyId, {
      recipientIds: recipients,
      consentVersion: env.consentVersion,
      precision,
      expiresInMinutes: minutes,
      initialPoint: {
        lat: current.coords.latitude,
        lng: current.coords.longitude,
        accuracy: current.coords.accuracy ?? undefined,
        capturedAt: new Date(current.timestamp).toISOString(),
      },
    });
  }, {
    invalidate: [["family", familyId, "location-shares"], ["family", familyId, "locations"]],
  });

  const change = useApiMutation(
    (input: { shareId: string; state: "active" | "paused" }) =>
      api.families.updateLocationShare(familyId, input.shareId, { state: input.state }),
    { invalidate: [["family", familyId, "location-shares"], ["family", familyId, "locations"]] }
  );

  const stop = useApiMutation(
    (shareId: string) => api.families.stopLocationShare(familyId, shareId),
    { invalidate: [["family", familyId, "location-shares"], ["family", familyId, "locations"]] }
  );

  const activeShares = (shares.data?.items ?? []).filter((share) => share.state === "active");
  const activeShareKey = activeShares.map((share) => share.id).join(",");
  const activeShareIds = activeShareKey ? activeShareKey.split(",") : [];

  const postCurrentLocation = useCallback(async (point: Coordinates) => {
    if (AppState.currentState !== "active") return;
    const shareIds = activeShareKey ? activeShareKey.split(",") : [];
    await Promise.all(shareIds.map((shareId) => api.families.postLocation(familyId, shareId, point)));
  }, [familyId, activeShareKey]);

  const tracker = useForegroundTracker(activeShareIds.length > 0, postCurrentLocation, {
    timeIntervalMs: 30_000,
    distanceIntervalM: 50,
    minGapMs: 15_000,
  });

  if (family.isPending || members.isPending || consents.isPending || shares.isPending || incoming.isPending) {
    return <Screen><Loading /></Screen>;
  }
  if (family.isError || members.isError || consents.isError || shares.isError || incoming.isError) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.md }}>
          <Notice tone="danger">{t("family.location.loadFailed")}</Notice>
          <Button
            title={t("common.retry")}
            variant="secondary"
            onPress={() =>
              void Promise.all([family.refetch(), members.refetch(), consents.refetch(), shares.refetch(), incoming.refetch()])
            }
          />
        </View>
      </Screen>
    );
  }

  const consented = consents.data.current["family-location-sharing"]?.granted === true;
  const eligible = members.data.items.filter((member) => !member.isMe);

  return (
    <Screen
      footer={
        consented ? (
          <Button
            title={t("family.location.start")}
            icon="mapPin"
            loading={start.isPending}
            disabled={picked.length === 0 || eligible.length === 0}
            onPress={() => start.mutate(undefined)}
          />
        ) : undefined
      }
    >
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Text variant="heading">{t("family.location.title")}</Text>

        {!consented ? (
          <Card>
            <View style={{ gap: s.sm }}>
              <Text variant="label">{t("family.location.consent.title")}</Text>
              <Text>{t("family.location.consent.body")}</Text>
              <Button title={t("loc.consent.agree")} loading={grant.isPending} onPress={() => grant.mutate(undefined)} />
            </View>
          </Card>
        ) : (
          <>
            <Notice tone="info">{t("family.location.consent.body")}</Notice>

            <Section title={t("family.location.choose")}>
              {eligible.length === 0 ? (
                <Notice tone="info">{t("family.location.noRecipients")}</Notice>
              ) : (
                <Card>
                  {eligible.map((member) => (
                    <Row
                      key={member.userId}
                      icon="user"
                      title={member.displayName}
                      subtitle={t(`role.${member.role}`)}
                      badge={
                        picked.includes(member.userId) ? (
                          <Badge tone="success" label={t("common.selected")} />
                        ) : undefined
                      }
                      onPress={() =>
                        setPicked((current) =>
                          current.includes(member.userId)
                            ? current.filter((value) => value !== member.userId)
                            : [...current, member.userId]
                        )
                      }
                    />
                  ))}
                </Card>
              )}
            </Section>

            <View style={{ gap: s.xs }}>
              <Text variant="label">{t("family.location.precision")}</Text>
              <Segmented
                value={precision}
                onChange={setPrecision}
                options={[
                  { value: "approximate", label: t("family.location.approximate") },
                  { value: "precise", label: t("family.location.precise") },
                ]}
              />
            </View>

            <View style={{ gap: s.xs }}>
              <Text variant="label">{t("family.location.duration")}</Text>
              <Segmented
                value={String(minutes)}
                onChange={(value) => setMinutes(Number(value))}
                options={DURATIONS.map((duration) => ({
                  value: String(duration),
                  label: duration < 60 ? `${duration} ${t("unit.min")}` : `${duration / 60} ${t("unit.hour")}`,
                }))}
              />
            </View>

            {activeShareIds.length ? (
              <Notice
                tone={tracker.status === "error" || tracker.status === "permission-lost" ? "danger" : "info"}
              >
                {t(`family.location.tracker.${tracker.status}`)}
              </Notice>
            ) : null}

            {start.error ? (
              <Notice tone="danger">
                {start.error instanceof Error ? start.error.message : t("family.location.unknownError")}
              </Notice>
            ) : null}

            <Section title={t("family.location.outgoing")}>
              {shares.data.items.length === 0 ? (
                <Text color="muted">{t("family.location.none")}</Text>
              ) : (
                <Card>
                  {shares.data.items.map((share) => (
                    <React.Fragment key={share.id}>
                      <Row
                        icon="mapPin"
                        title={`${t(`shareState.${share.state}`)} · ${t(`family.location.${share.precision}`)}`}
                        subtitle={`${t("family.location.duration")}: ${formatDateTime(share.expiresAt, locale)}`}
                      />
                      {share.state === "active" || share.state === "paused" ? (
                        <View style={{ gap: s.sm, paddingVertical: s.xs }}>
                          <Button
                            title={share.state === "active" ? t("family.location.pause") : t("family.location.resume")}
                            variant="secondary"
                            loading={change.isPending}
                            onPress={() =>
                              change.mutate({ shareId: share.id, state: share.state === "active" ? "paused" : "active" })
                            }
                          />
                          <Button
                            title={t("family.location.stop")}
                            variant="destructive"
                            loading={stop.isPending}
                            onPress={() => stop.mutate(share.id)}
                          />
                        </View>
                      ) : null}
                    </React.Fragment>
                  ))}
                </Card>
              )}
            </Section>

            <Section title={t("family.location.incoming")}>
              {incoming.data.items.length === 0 ? (
                <Text color="muted">{t("family.location.none")}</Text>
              ) : (
                <View style={{ gap: s.md }}>
                  {incoming.data.items.map((location) => (
                    <Card key={location.id}>
                      <View style={{ gap: s.sm }}>
                        <Row
                          icon="mapPin"
                          title={location.ownerName}
                          subtitle={
                            location.latest
                              ? `${t("family.location.lastUpdated", { at: formatDateTime(location.latest.capturedAt, locale) })}${location.stale ? ` · ${t("family.location.stale")}` : ""}`
                              : t("family.location.noFix")
                          }
                          badge={<Badge tone="info" label={t(`family.location.${location.precision}`)} />}
                        />
                        {location.latest ? (
                          <>
                            <LocationMap
                              latitude={location.latest.lat}
                              longitude={location.latest.lng}
                              title={location.ownerName}
                              openMapsLabel={t("map.openGoogle")}
                              onOpenMaps={() => {
                                void Linking.openURL(
                                  `https://www.google.com/maps/search/?api=1&query=${location.latest!.lat},${location.latest!.lng}`
                                ).catch(() => toast.show(t("family.location.unknownError"), "danger"));
                              }}
                            />
                            <Button
                              title={trackingId === location.id ? t("map.stopTracking") : t("map.track")}
                              variant="secondary"
                              icon="navigation"
                              onPress={() => setTrackingId((current) => (current === location.id ? null : location.id))}
                            />
                          </>
                        ) : null}
                      </View>
                    </Card>
                  ))}
                </View>
              )}
            </Section>

            <Text variant="caption" color="muted">{t("family.noAutoShare.long")}</Text>
          </>
        )}
      </View>
    </Screen>
  );
}