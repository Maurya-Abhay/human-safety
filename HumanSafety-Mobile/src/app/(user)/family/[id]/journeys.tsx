import React, { useCallback, useState } from "react";
import { AppState, Linking, View } from "react-native";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import type { Coordinates, SharePrecision } from "@/api/contracts";
import { Badge, Button, Card, Loading, Notice, Row, Screen, Section, Segmented, Text, TextField } from "@/components/ui";
import { DateTimeField } from "@/components/forms/DateTimeField";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission, useForegroundTracker } from "@/permissions/useForegroundTracker";
import { useToast } from "@/providers/ToastProvider";
import { env } from "@/config/env";
import { formatDateTime } from "@/utils/format";

const DURATIONS = [30, 60, 120, 240, 480, 1440];
const JOURNEY_STATE_LABEL = {
  active: "family.journeys.state.active",
  completed: "family.journeys.state.completed",
  cancelled: "family.journeys.state.cancelled",
  expired: "family.journeys.state.expired",
} as const;

export default function FamilyJourneys() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();
  const familyId = id;

  const members = useApiQuery(["family", familyId, "members"], () => api.families.members(familyId));
  const journeys = useApiQuery(["family", familyId, "journeys"], () => api.families.journeys(familyId), { refetchInterval: 30_000 });
  const consents = useApiQuery(["consents"], () => api.privacy.consents());

  const [destination, setDestination] = useState("");
  const [etaAt, setEtaAt] = useState(() => new Date(Date.now() + 60 * 60_000));
  const [minutes, setMinutes] = useState(240);
  const [precision, setPrecision] = useState<SharePrecision>("approximate");
  const [recipients, setRecipients] = useState<string[]>([]);

  const consented = consents.data?.current["family-location-sharing"]?.granted === true;
  const eligible = (members.data?.items ?? []).filter((member) => !member.isMe);

  const create = useApiMutation(async () => {
    if (recipients.length === 0 || destination.trim().length < 2) {
      throw new Error("Enter a destination and select at least one family member.");
    }
    const permission = await ensureForegroundPermission();
    if (permission !== "granted") {
      throw new Error(
        permission === "blocked"
          ? "Location permission is blocked. Enable foreground location access in device settings."
          : "Foreground location permission is required to share a journey."
      );
    }
    const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const point: Coordinates = {
      lat: current.coords.latitude,
      lng: current.coords.longitude,
      accuracy: current.coords.accuracy ?? undefined,
      capturedAt: new Date(current.timestamp).toISOString(),
    };
    return api.families.createJourney(familyId, {
      destination: destination.trim(),
      recipientIds: recipients,
      consentVersion: env.consentVersion,
      precision,
      etaAt: etaAt.toISOString(),
      expiresInMinutes: minutes,
      initialPoint: point,
    });
  }, {
    invalidate: [["family", familyId, "journeys"]],
    onSuccess: () => {
      setDestination("");
      setRecipients([]);
    },
  });

  const setState = useApiMutation(
    (input: { journeyId: string; state: "completed" | "cancelled" }) =>
      api.families.setJourneyState(familyId, input.journeyId, input.state),
    { invalidate: [["family", familyId, "journeys"]] }
  );

  const activeOwned = (journeys.data?.items ?? []).filter((journey) => journey.isOwner && journey.state === "active");
  const activeKey = activeOwned.map((journey) => journey.id).join(",");

  const postCurrentLocation = useCallback(async (point: Coordinates) => {
    if (AppState.currentState !== "active") return;
    const ids = activeKey ? activeKey.split(",") : [];
    await Promise.all(ids.map((journeyId) => api.families.postJourneyLocation(familyId, journeyId, point)));
  }, [familyId, activeKey]);

  const tracker = useForegroundTracker(activeOwned.length > 0, postCurrentLocation, {
    timeIntervalMs: 30_000,
    distanceIntervalM: 50,
    minGapMs: 15_000,
  });

  if (members.isPending || journeys.isPending || consents.isPending) return <Screen><Loading /></Screen>;
  if (members.isError || journeys.isError || consents.isError) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.md }}>
          <Notice tone="danger">{t("family.location.loadFailed")}</Notice>
          <Button
            title={t("common.retry")}
            variant="secondary"
            onPress={() => void Promise.all([members.refetch(), journeys.refetch(), consents.refetch()])}
          />
        </View>
      </Screen>
    );
  }

  const toggleRecipient = (userId: string) =>
    setRecipients((current) =>
      current.includes(userId) ? current.filter((value) => value !== userId) : [...current, userId]
    );

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Text variant="heading">{t("family.journeys.title")}</Text>
        <Notice tone="info">{t("family.journeys.note")}</Notice>
        {!consented ? (
          <Button
            title={t("family.alerts.consent")}
            variant="secondary"
            onPress={() => router.push("/(user)/settings/privacy")}
          />
        ) : null}

        {consented && eligible.length > 0 ? (
          <Section title={t("family.journeys.start")}>
            <View style={{ gap: s.md }}>
              <TextField
                label={t("family.journeys.destination")}
                value={destination}
                onChangeText={setDestination}
                maxLength={160}
              />
              <DateTimeField
                label={t("family.journeys.eta")}
                value={etaAt}
                onChange={setEtaAt}
                minimumDate={new Date()}
              />
              <View style={{ gap: s.xs }}>
                <Text variant="label">{t("family.journeys.duration")}</Text>
                <Segmented
                  value={String(minutes)}
                  onChange={(value) => setMinutes(Number(value))}
                  options={DURATIONS.map((duration) => ({
                    value: String(duration),
                    label: duration < 60 ? `${duration} ${t("unit.min")}` : `${duration / 60} ${t("unit.hour")}`,
                  }))}
                />
              </View>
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
                <Text variant="label">{t("family.journeys.shareWith")}</Text>
                <Card>
                  {eligible.map((member) => (
                    <Row
                      key={member.userId}
                      icon="user"
                      title={member.displayName}
                      badge={
                        recipients.includes(member.userId) ? (
                          <Badge tone="success" label={t("common.selected")} />
                        ) : undefined
                      }
                      onPress={() => toggleRecipient(member.userId)}
                    />
                  ))}
                </Card>
              </View>
              <Button
                title={t("family.journeys.start")}
                icon="mapPin"
                loading={create.isPending}
                disabled={destination.trim().length < 2 || recipients.length === 0}
                onPress={() => create.mutate(undefined)}
              />
              {create.error ? (
                <Notice tone="danger">
                  {create.error instanceof Error ? create.error.message : t("family.location.unknownError")}
                </Notice>
              ) : null}
            </View>
          </Section>
        ) : null}

        {activeOwned.length ? (
          <Notice
            tone={tracker.status === "error" || tracker.status === "permission-lost" ? "danger" : "info"}
          >
            {t(`family.location.tracker.${tracker.status}`)}
          </Notice>
        ) : null}

        <Section title={t("family.location.incoming")}>
          {journeys.data.items.length === 0 ? (
            <Text color="muted">{t("family.journeys.empty")}</Text>
          ) : (
            <Card>
              {journeys.data.items.map((journey) => (
                <React.Fragment key={journey.id}>
                  <Row
                    icon="mapPin"
                    title={journey.destination}
                    subtitle={`${journey.isOwner ? t("family.you") : journey.ownerName} · ${t(JOURNEY_STATE_LABEL[journey.state])} · ${t("family.journeys.eta")}: ${formatDateTime(journey.etaAt, locale)}${journey.latest ? ` · ${t("family.journeys.lastUpdated", { at: formatDateTime(journey.latest.capturedAt, locale) })}` : ` · ${t("family.journeys.noFix")}`}${journey.stale ? ` · ${t("family.location.stale")}` : ""}`}
                    badge={
                      <Badge
                        tone={journey.state === "active" ? "info" : journey.state === "completed" ? "success" : "neutral"}
                        label={t(JOURNEY_STATE_LABEL[journey.state])}
                      />
                    }
                    onPress={
                      journey.latest
                        ? () => {
                            void Linking.openURL(`https://maps.google.com/?q=${journey.latest!.lat},${journey.latest!.lng}`).catch(
                              () => toast.show(t("family.location.unknownError"), "danger")
                            );
                          }
                        : undefined
                    }
                  />
                  {journey.isOwner && journey.state === "active" ? (
                    <View style={{ gap: s.sm, paddingVertical: s.xs }}>
                      <Button
                        title={t("family.journeys.complete")}
                        variant="secondary"
                        loading={setState.isPending}
                        onPress={() => setState.mutate({ journeyId: journey.id, state: "completed" })}
                      />
                      <Button
                        title={t("family.journeys.cancel")}
                        variant="destructive"
                        loading={setState.isPending}
                        onPress={() => setState.mutate({ journeyId: journey.id, state: "cancelled" })}
                      />
                    </View>
                  ) : null}
                </React.Fragment>
              ))}
            </Card>
          )}
        </Section>
      </View>
    </Screen>
  );
}