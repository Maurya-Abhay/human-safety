import React, { useState } from "react";
import { Linking, View } from "react-native";
import { api } from "@/api/instance";
import type { GeocodeResult, NearbyPlacesResult, OsmPlace, PlaceReportReason } from "@/api/contracts";
import { Badge, Button, Card, Chip, ChipRow, ConfirmDialog, Loading, Notice, Row, Screen, Section, Text, TextField } from "@/components/ui";
import { useI18n } from "@/localization/I18nProvider";
import type { TKey } from "@/localization/en";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { currentPoint, ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { PLACE_CATEGORIES, RADIUS_OPTIONS_KM, safeExternalUrl, telUrl, toggleCategory } from "@/features/shared/places";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

type Origin = { lat: number; lng: number; label: string };
const REASONS: PlaceReportReason[] = ["incorrect-contact", "incorrect-address", "closed-or-unavailable", "other"];

/** Public emergency directory from OpenStreetMap (Overpass via the HumanSafety backend). External data: always badged "not verified". */
export default function NearbyPlaces() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [types, setTypes] = useState<(typeof PLACE_CATEGORIES)[number][]>(["hospital", "police"]);
  const [radius, setRadius] = useState<number>(5);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<GeocodeResult["items"]>([]);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [data, setData] = useState<NearbyPlacesResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [reporting, setReporting] = useState<OsmPlace | null>(null);
  const [reason, setReason] = useState<PlaceReportReason>("incorrect-contact");
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);

  async function run(next: Origin, selected = types, km = radius) {
    if (!selected.length) {
      setMessage(t("places.pickType"));
      return;
    }
    setBusy(true);
    setMessage(null);
    setOrigin(next);
    setMatches([]);
    try {
      setData(await api.places.nearby({ lat: next.lat, lng: next.lng, radiusKm: km, types: selected }));
    } catch (error) {
      setData(null);
      setMessage(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  async function locateMe() {
    setMessage(null);
    const permission = await ensureForegroundPermission();
    if (permission !== "granted") {
      setMessage(t("places.locDenied"));
      return;
    }
    setBusy(true);
    const point = await currentPoint();
    setBusy(false);
    if (!point) {
      setMessage(t("places.locFail"));
      return;
    }
    await run({ lat: point.lat, lng: point.lng, label: t("places.useLocation") });
  }

  async function lookup() {
    setMessage(null);
    setMatches([]);
    if (query.trim().length < 3) {
      setMessage(t("places.minChars"));
      return;
    }
    setBusy(true);
    try {
      const result = await api.places.geocode(query.trim());
      const [only] = result.items;
      if (!only) setMessage(t("places.noMatch"));
      else if (result.items.length === 1) await run({ lat: only.lat, lng: only.lng, label: only.name });
      else setMatches(result.items);
    } catch (error) {
      setMessage(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  async function submitReport() {
    if (!reporting) return;
    setBusy(true);
    try {
      await api.places.report({ place: reporting, reason });
      setSent(true);
      setReporting(null);
      setConsent(false);
    } catch (error) {
      setMessage(describeError(error, t));
      setReporting(null);
    } finally {
      setBusy(false);
    }
  }

  const open = (url: string | null) => {
    if (url) void Linking.openURL(url);
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="warning">{t("places.external")}</Notice>
        {sent ? <Notice tone="success">{t("places.reported")}</Notice> : null}

        <Section title={t("places.types")}>
          <View style={{ gap: s.sm }}>
            <ChipRow>
              {PLACE_CATEGORIES.map((c) => (
                <Chip
                  key={c}
                  label={t(`places.cat.${c}` as TKey)}
                  selected={types.includes(c)}
                  onPress={() => {
                    const next = toggleCategory(types, c);
                    setTypes(next);
                    if (origin) void run(origin, next);
                  }}
                />
              ))}
            </ChipRow>
            <ChipRow>
              {RADIUS_OPTIONS_KM.map((km) => (
                <Chip
                  key={km}
                  label={t("places.radius", { n: km })}
                  selected={radius === km}
                  onPress={() => {
                    setRadius(km);
                    if (origin) void run(origin, types, km);
                  }}
                />
              ))}
            </ChipRow>
          </View>
        </Section>

        <Button title={t("places.useLocation")} icon="mapPin" loading={busy} onPress={() => void locateMe()} />

        <View style={{ gap: s.sm }}>
          <TextField
            label={t("places.search")}
            value={query}
            onChangeText={setQuery}
            maxLength={100}
            returnKeyType="search"
            onSubmitEditing={() => void lookup()}
          />
          <Button title={t("places.searchBtn")} variant="secondary" icon="search" disabled={busy} onPress={() => void lookup()} />
        </View>

        {matches.length ? (
          <Card>
            {matches.map((m) => (
              <Row
                key={`${m.lat},${m.lng}`}
                icon="mapPin"
                title={m.name}
                onPress={() => void run({ lat: m.lat, lng: m.lng, label: m.name })}
              />
            ))}
          </Card>
        ) : null}

        {message ? <Notice tone="danger">{message}</Notice> : null}
        {busy && !data ? <Loading /> : null}
        {data?.dataStatus === "stale" ? (
          <Notice tone="warning">{t("places.stale", { when: formatDateTime(data.fetchedAt, locale) })}</Notice>
        ) : null}

        {data && origin ? (
          <Section title={data.items.length ? t("places.count", { count: data.items.length, where: origin.label }) : undefined}>
            <View style={{ gap: s.sm }}>
              {data.items.length === 0 ? (
                <Text color="muted">{t("places.none", { n: radius })}</Text>
              ) : (
                data.items.map((p) => {
                  const tel = telUrl(p.phone);
                  return (
                    <Card key={p.id}>
                      <View style={{ gap: s.xs }}>
                        <Text variant="title">{p.name}</Text>
                        <View style={{ flexDirection: "row", gap: s.sm, flexWrap: "wrap" }}>
                          <Badge tone="info" label={t(`places.cat.${p.category}` as TKey)} />
                          <Badge tone="neutral" label={`${p.distanceKm} km`} />
                          <Badge tone="warning" label={t("places.notVerified")} />
                        </View>
                        {p.address ? <Text color="muted">{p.address}</Text> : null}
                        {p.openingHours ? <Text variant="caption" color="muted">{t("places.hours", { h: p.openingHours })}</Text> : null}
                        {tel ? (
                          <Button title={`${t("places.call")} ${p.phone}`} icon="phone" onPress={() => open(tel)} />
                        ) : (
                          <Text variant="caption" color="muted">{t("places.noPhone")}</Text>
                        )}
                        <Button
                          title={t("places.directions")}
                          variant="secondary"
                          icon="navigation"
                          onPress={() => open(safeExternalUrl(p.directionsUrl))}
                        />
                        <Button
                          title={t("places.report")}
                          variant="text"
                          onPress={() => {
                            setSent(false);
                            setReporting(p);
                          }}
                        />
                      </View>
                    </Card>
                  );
                })
              )}
              <Text variant="caption" color="muted">{t("places.attribution")} · {data.disclaimer}</Text>
            </View>
          </Section>
        ) : null}
      </View>

      <ConfirmDialog
        visible={!!reporting}
        title={t("places.reportTitle")}
        message={reporting?.name}
        confirmLabel={t("places.reportSend")}
        loading={busy}
        onConfirm={() => {
          if (consent) void submitReport();
        }}
        onCancel={() => setReporting(null)}
      >
        <View style={{ gap: s.sm }}>
          <ChipRow>
            {REASONS.map((r) => (
              <Chip
                key={r}
                label={t(`places.reason.${r}` as TKey)}
                selected={reason === r}
                onPress={() => setReason(r)}
              />
            ))}
          </ChipRow>
          <Chip label={t("places.reportConsent")} selected={consent} onPress={() => setConsent(!consent)} />
        </View>
      </ConfirmDialog>
    </Screen>
  );
}