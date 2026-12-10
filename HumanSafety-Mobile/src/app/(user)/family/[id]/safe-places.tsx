import React, { useState } from "react";
import { Linking, View } from "react-native";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import type { SharePrecision } from "@/api/contracts";
import { Badge, Button, Card, Loading, Notice, Row, Screen, Section, Segmented, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { useToast } from "@/providers/ToastProvider";
import { env } from "@/config/env";
import { formatDateTime } from "@/utils/format";

type PlaceCategory = "home" | "work" | "school" | "other";
const CATEGORIES: PlaceCategory[] = ["home", "work", "school", "other"];
const RADII = [100, 200, 500];

export default function FamilySafePlaces() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();
  const familyId = id;

  const members = useApiQuery(["family", familyId, "members"], () => api.families.members(familyId));
  const places = useApiQuery(["family", familyId, "safe-places"], () => api.families.safePlaces(familyId));
  const consents = useApiQuery(["consents"], () => api.privacy.consents());

  const [name, setName] = useState("");
  const [category, setCategory] = useState<PlaceCategory>("home");
  const [precision, setPrecision] = useState<SharePrecision>("approximate");
  const [radiusMeters, setRadiusMeters] = useState(200);
  const [recipients, setRecipients] = useState<string[]>([]);

  const consented = consents.data?.current["family-location-sharing"]?.granted === true;
  const eligible = (members.data?.items ?? []).filter((member) => !member.isMe);

  const create = useApiMutation(async () => {
    if (!name.trim() || recipients.length === 0) {
      throw new Error("Enter a name and select at least one family member.");
    }
    const permission = await ensureForegroundPermission();
    if (permission !== "granted") {
      throw new Error(
        permission === "blocked"
          ? "Location permission is blocked. Enable foreground location access in device settings."
          : "Foreground location permission is required to save a safe place."
      );
    }
    const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return api.families.createSafePlace(familyId, {
      name: name.trim(),
      category,
      recipientIds: recipients,
      precision,
      lat: current.coords.latitude,
      lng: current.coords.longitude,
      radiusMeters,
      consentVersion: env.consentVersion,
    });
  }, {
    invalidate: [["family", familyId, "safe-places"]],
    onSuccess: () => {
      setName("");
      setRecipients([]);
    },
  });

  const remove = useApiMutation(
    (safePlaceId: string) => api.families.deleteSafePlace(familyId, safePlaceId),
    { invalidate: [["family", familyId, "safe-places"]] }
  );

  if (members.isPending || places.isPending || consents.isPending) return <Screen><Loading /></Screen>;
  if (members.isError || places.isError || consents.isError) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.md }}>
          <Notice tone="danger">{t("family.location.loadFailed")}</Notice>
          <Button
            title={t("common.retry")}
            variant="secondary"
            onPress={() => void Promise.all([members.refetch(), places.refetch(), consents.refetch()])}
          />
        </View>
      </Screen>
    );
  }

  const canCreate = consented && eligible.length > 0;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Text variant="heading">{t("family.safePlaces.title")}</Text>
        <Notice tone="info">{t("family.safePlaces.note")}</Notice>
        {!consented ? (
          <Button
            title={t("family.alerts.consent")}
            variant="secondary"
            onPress={() => router.push("/(user)/settings/privacy")}
          />
        ) : null}

        {canCreate ? (
          <Section title={t("family.safePlaces.create")}>
            <View style={{ gap: s.md }}>
              <TextField
                label={t("family.safePlaces.name")}
                value={name}
                onChangeText={setName}
                maxLength={100}
              />
              <View style={{ gap: s.xs }}>
                <Text variant="label">{t("family.safePlaces.category")}</Text>
                <Segmented
                  value={category}
                  onChange={setCategory}
                  options={CATEGORIES.map((value) => ({ value, label: t(`safePlaceCategory.${value}`) }))}
                />
              </View>
              <View style={{ gap: s.xs }}>
                <Text variant="label">{t("family.safePlaces.shareWith")}</Text>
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
                      onPress={() =>
                        setRecipients((current) =>
                          current.includes(member.userId)
                            ? current.filter((value) => value !== member.userId)
                            : [...current, member.userId]
                        )
                      }
                    />
                  ))}
                </Card>
              </View>
              <View style={{ gap: s.xs }}>
                <Text variant="label">{t("family.safePlaces.precision")}</Text>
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
                <Text variant="label">{t("family.safePlaces.radius")}</Text>
                <Segmented
                  value={String(radiusMeters)}
                  onChange={(value) => setRadiusMeters(Number(value))}
                  options={RADII.map((value) => ({ value: String(value), label: String(value) }))}
                />
              </View>
              <Button
                title={t("family.safePlaces.create")}
                icon="plus"
                loading={create.isPending}
                disabled={name.trim().length < 2 || recipients.length === 0}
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

        <Section title={t("family.location.incoming")}>
          {places.data.items.length === 0 ? (
            <Text color="muted">{t("family.safePlaces.empty")}</Text>
          ) : (
            <Card>
              {places.data.items.map((place) => {
                const mine = members.data.items.find((member) => member.isMe)?.userId === place.ownerId;
                return (
                  <React.Fragment key={place.id}>
                    <Row
                      icon="mapPin"
                      title={place.name}
                      subtitle={`${t(`safePlaceCategory.${place.category}`)} · ${t("family.safePlaces.owner", { name: place.ownerName })} · ${formatDateTime(place.updatedAt, locale)}`}
                      badge={<Badge tone="info" label={t(`family.location.${place.precision}`)} />}
                      onPress={() => {
                        void Linking.openURL(`https://maps.google.com/?q=${place.lat},${place.lng}`).catch(() =>
                          toast.show(t("family.location.unknownError"), "danger")
                        );
                      }}
                    />
                    {mine ? (
                      <View style={{ paddingVertical: s.xs }}>
                        <Button
                          title={t("family.safePlaces.remove")}
                          variant="destructive"
                          loading={remove.isPending}
                          onPress={() => remove.mutate(place.id)}
                        />
                      </View>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </Card>
          )}
        </Section>
      </View>
    </Screen>
  );
}