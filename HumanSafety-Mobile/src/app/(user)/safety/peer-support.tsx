import React, { useState } from "react";
import { Alert, View } from "react-native";
import * as Location from "expo-location";
import { router } from "expo-router";
import { api } from "@/api/instance";
import type { ConsentType, PeerSupportReportCategory, PeerSupportTopic } from "@/api/contracts";
import { Badge, Button, Card, Loading, Notice, Row, Screen, Section, Segmented, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { env } from "@/config/env";
import { formatDateTime } from "@/utils/format";

const TOPICS: PeerSupportTopic[] = ["emotional-support", "safety-planning", "practical-guidance"];
const REPORT_CATEGORIES: PeerSupportReportCategory[] = ["harassment", "unsafe-advice", "underage", "spam", "other"];
const RADII = [5, 15, 25, 50];
const topicKey = (topic: PeerSupportTopic) => `peerSupport.topic.${topic}` as const;
const reportKey = (category: PeerSupportReportCategory) => `peerSupport.report.${category}` as const;

export default function PeerSupport() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const availability = useApiQuery(["peer-support", "availability"], () => api.peerSupport.availability());
  const consents = useApiQuery(["consents"], () => api.privacy.consents());
  const requests = useApiQuery(["peer-support", "requests"], () => api.peerSupport.requests(), { refetchInterval: 30_000 });
  const blocks = useApiQuery(["peer-support", "blocks"], () => api.peerSupport.blocks());

  const [topicSelection, setTopicSelection] = useState<PeerSupportTopic[] | null>(null);
  const [matchTopic, setMatchTopic] = useState<PeerSupportTopic>("emotional-support");
  const [radiusKm, setRadiusKm] = useState(25);
  const [reportCategory, setReportCategory] = useState<PeerSupportReportCategory>("other");
  const [reportDetails, setReportDetails] = useState("");

  const current = consents.data?.current ?? {};
  const adultConsent = current["peer-support"]?.granted === true;
  const locationConsent = current["peer-support-location"]?.granted === true;
  const topics: PeerSupportTopic[] = topicSelection ?? (availability.data?.topics.length ? availability.data.topics : ["emotional-support"]);

  const invalidatePeer = [["peer-support"], ["consents"]];

  const recordConsent = useApiMutation(
    (value: { type: ConsentType; granted: boolean }) => api.privacy.record({ ...value, version: env.consentVersion }),
    { invalidate: invalidatePeer }
  );

  const setAvailability = useApiMutation(
    async (enabled: boolean) => {
      if (!enabled) return api.peerSupport.setAvailability({ available: false });
      if (!adultConsent || !locationConsent) throw new Error(t("peerSupport.consentRequired"));
      if (!topics.length) throw new Error(t("peerSupport.chooseTopic"));
      const permission = await ensureForegroundPermission();
      if (permission !== "granted") {
        throw new Error(permission === "blocked" ? t("perm.location.blocked") : t("perm.location.denied"));
      }
      const point = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return api.peerSupport.setAvailability({
        available: true,
        adultAttestation: true,
        topics,
        location: { lat: point.coords.latitude, lng: point.coords.longitude },
      });
    },
    { invalidate: [["peer-support"]] }
  );

  const search = useApiMutation(async () => {
    if (!adultConsent || !locationConsent) throw new Error(t("peerSupport.consentRequired"));
    const permission = await ensureForegroundPermission();
    if (permission !== "granted") {
      throw new Error(permission === "blocked" ? t("perm.location.blocked") : t("perm.location.denied"));
    }
    const point = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return api.peerSupport.matches({ topic: matchTopic, lat: point.coords.latitude, lng: point.coords.longitude, radiusKm });
  });

  const createRequest = useApiMutation(
    async (supporterId: string) => {
      const permission = await ensureForegroundPermission();
      if (permission !== "granted") {
        throw new Error(permission === "blocked" ? t("perm.location.blocked") : t("perm.location.denied"));
      }
      const point = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return api.peerSupport.request({
        supporterId,
        topic: matchTopic,
        location: { lat: point.coords.latitude, lng: point.coords.longitude },
        radiusKm,
      });
    },
    { invalidate: [["peer-support", "requests"]] }
  );

  const respond = useApiMutation<{ id: string; action: "accept" | "decline" | "close" }, { id: string; status: string }>(
    (value) => api.peerSupport[value.action](value.id),
    { invalidate: [["peer-support"]] }
  );
  const block = useApiMutation((userId: string) => api.peerSupport.block(userId), { invalidate: [["peer-support"]] });
  const unblock = useApiMutation((userId: string) => api.peerSupport.unblock(userId), { invalidate: [["peer-support", "blocks"]] });
  const report = useApiMutation(
    (requestId: string) =>
      api.peerSupport.report({
        requestId,
        category: reportCategory,
        ...(reportDetails.trim() ? { details: reportDetails.trim() } : {}),
      }),
    { invalidate: [["peer-support"]], onSuccess: () => setReportDetails("") }
  );

  if (availability.isPending || consents.isPending || requests.isPending || blocks.isPending) {
    return <Screen><Loading /></Screen>;
  }

  if (availability.isError || consents.isError || requests.isError || blocks.isError) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.sm }}>
          <Notice tone="danger">{t("peerSupport.loadFailed")}</Notice>
          <Button
            title={t("common.retry")}
            variant="secondary"
            onPress={() => {
              void Promise.all([availability.refetch(), consents.refetch(), requests.refetch(), blocks.refetch()]);
            }}
          />
        </View>
      </Screen>
    );
  }

  const active = availability.data.available;
  const toggleTopic = (topic: PeerSupportTopic) =>
    setTopicSelection((selected) => {
      const currentTopics = selected ?? topics;
      return currentTopics.includes(topic) ? currentTopics.filter((item) => item !== topic) : [...currentTopics, topic];
    });

  const askToBlock = (userId: string) =>
    Alert.alert(t("peerSupport.block"), t("peerSupport.block.confirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("peerSupport.block"), style: "destructive", onPress: () => block.mutate(userId) },
    ]);

  const askToReport = (requestId: string) =>
    Alert.alert(t("peerSupport.report"), t("peerSupport.report.confirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("peerSupport.report"), style: "destructive", onPress: () => report.mutate(requestId) },
    ]);

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Text variant="heading">{t("peerSupport.title")}</Text>
        <Notice tone="warning">{t("peerSupport.note")}</Notice>
        <Notice tone="info">{t("peerSupport.location.note")}</Notice>
        <Notice tone="info">{t("peerSupport.phone.note")}</Notice>

        <Section title={t("privacy.consent.note")}>
          <Card>
            <SwitchRow
              label={t("consent.peer-support")}
              hint={t("peerSupport.adult")}
              value={adultConsent}
              disabled={recordConsent.isPending}
              onValueChange={(granted) => recordConsent.mutate({ type: "peer-support", granted })}
            />
            <SwitchRow
              label={t("consent.peer-support-location")}
              hint={t("peerSupport.locationConsent")}
              value={locationConsent}
              disabled={recordConsent.isPending}
              onValueChange={(granted) => recordConsent.mutate({ type: "peer-support-location", granted })}
            />
            {!adultConsent || !locationConsent ? (
              <Button title={t("privacy.consent.note")} variant="text" onPress={() => router.push("/(user)/settings/privacy")} />
            ) : null}
          </Card>
        </Section>

        <Section title={t("peerSupport.offer")}>
          <View style={{ gap: s.sm }}>
            <Text variant="small" color="muted">{t("peerSupport.topics")}</Text>
            <Card>
              {TOPICS.map((topic) => (
                <Row
                  key={topic}
                  icon="heart"
                  title={t(topicKey(topic))}
                  badge={topics.includes(topic) ? <Badge tone="success" label={t("common.selected")} /> : undefined}
                  onPress={() => toggleTopic(topic)}
                />
              ))}
            </Card>
            <Button
              title={active ? t("peerSupport.disable") : t("peerSupport.enable")}
              variant={active ? "destructive" : "primary"}
              loading={setAvailability.isPending}
              disabled={!active && (!adultConsent || !locationConsent || topics.length === 0)}
              onPress={() => setAvailability.mutate(!active)}
            />
            {active && availability.data.availableUntil ? (
              <Text variant="caption" color="muted">
                {t("peerSupport.expiry", { date: formatDateTime(availability.data.availableUntil, locale) })}
              </Text>
            ) : null}
          </View>
        </Section>

        <Section title={t("peerSupport.find")}>
          <View style={{ gap: s.sm }}>
            <Text variant="label">{t("peerSupport.topic")}</Text>
            <Segmented
              value={matchTopic}
              onChange={setMatchTopic}
              options={TOPICS.map((topic) => ({ value: topic, label: t(topicKey(topic)) }))}
            />
            <Text variant="label">{t("peerSupport.radius")}</Text>
            <Segmented
              value={String(radiusKm)}
              onChange={(value) => setRadiusKm(Number(value))}
              options={RADII.map((radius) => ({ value: String(radius), label: `${radius} km` }))}
            />
            <Button
              title={t("peerSupport.find")}
              icon="search"
              loading={search.isPending}
              disabled={!adultConsent || !locationConsent}
              onPress={() => search.mutate(undefined)}
            />
            {search.data?.items.length === 0 ? <Text color="muted">{t("peerSupport.noMatches")}</Text> : null}
            {search.data?.items.length ? (
              <Card>
                {search.data.items.map((match) => (
                  <View key={match.supporterId} style={{ gap: s.xs, paddingBottom: s.xs }}>
                    <Row
                      icon="user"
                      title={match.firstName}
                      subtitle={`${t(`peerSupport.distance.${match.distance}`)} · ${match.topics.map((topic) => t(topicKey(topic))).join(", ")}`}
                    />
                    <Button
                      title={t("peerSupport.request")}
                      variant="secondary"
                      loading={createRequest.isPending}
                      onPress={() => createRequest.mutate(match.supporterId)}
                    />
                  </View>
                ))}
              </Card>
            ) : null}
          </View>
        </Section>

        <Section title={t("peerSupport.requests")}>
          {requests.data.items.length === 0 ? (
            <Text color="muted">{t("peerSupport.emptyRequests")}</Text>
          ) : (
            <Card>
              {requests.data.items.map((item) => (
                <View key={item.id} style={{ gap: s.sm, paddingVertical: s.xs }}>
                  <Row
                    icon="user"
                    title={`${item.peerName} · ${t(`peerSupport.topic.${item.topic}`)}`}
                    subtitle={`${t(item.direction === "incoming" ? "peerSupport.incoming" : "peerSupport.outgoing")} · ${t(`peerSupport.status.${item.status}`)}${item.peerPhone ? ` · ${item.peerPhone}` : ""}`}
                    badge={
                      <Badge
                        tone={item.status === "accepted" ? "success" : item.status === "pending" ? "info" : "neutral"}
                        label={t(`peerSupport.status.${item.status}`)}
                      />
                    }
                  />
                  {item.direction === "incoming" && item.status === "pending" ? (
                    <View style={{ gap: s.xs }}>
                      <Button
                        title={t("peerSupport.accept")}
                        variant="secondary"
                        loading={respond.isPending}
                        onPress={() => respond.mutate({ id: item.id, action: "accept" })}
                      />
                      <Button
                        title={t("peerSupport.decline")}
                        variant="text"
                        loading={respond.isPending}
                        onPress={() => respond.mutate({ id: item.id, action: "decline" })}
                      />
                    </View>
                  ) : null}
                  {item.status === "pending" || item.status === "accepted" ? (
                    <Button
                      title={t("peerSupport.close")}
                      variant="destructive"
                      loading={respond.isPending}
                      onPress={() => respond.mutate({ id: item.id, action: "close" })}
                    />
                  ) : null}
                  <Button title={t("peerSupport.block")} variant="text" loading={block.isPending} onPress={() => askToBlock(item.peerId)} />
                  <Text variant="label">{t("peerSupport.reportCategory")}</Text>
                  <Segmented
                    value={reportCategory}
                    onChange={setReportCategory}
                    options={REPORT_CATEGORIES.map((category) => ({ value: category, label: t(reportKey(category)) }))}
                  />
                  <TextField
                    label={t("peerSupport.reportDetails")}
                    value={reportDetails}
                    onChangeText={setReportDetails}
                    maxLength={1000}
                    multiline
                  />
                  <Button
                    title={t("peerSupport.report")}
                    variant="destructive"
                    loading={report.isPending}
                    onPress={() => askToReport(item.id)}
                  />
                </View>
              ))}
            </Card>
          )}
        </Section>

        <Section title={t("peerSupport.blocked")}>
          {blocks.data.items.length === 0 ? (
            <Text color="muted">{t("peerSupport.emptyBlocks")}</Text>
          ) : (
            <Card>
              {blocks.data.items.map((item) => (
                <Row
                  key={item.userId}
                  icon="user"
                  title={item.name}
                  right={
                    <Button
                      title={t("peerSupport.unblock")}
                      variant="text"
                      loading={unblock.isPending}
                      onPress={() => unblock.mutate(item.userId)}
                    />
                  }
                />
              ))}
            </Card>
          )}
        </Section>

        <Notice tone="info">{t("disclaimer.notDispatch")}</Notice>
      </View>
    </Screen>
  );
}