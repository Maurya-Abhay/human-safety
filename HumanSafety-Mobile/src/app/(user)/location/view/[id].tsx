import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ErrorState, Loading, Notice, Screen, Text } from "@/components/ui";
import { LocationMap } from "@/components/ui/LocationMap";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { keyOf } from "@/features/shared/status";

/** Recipient view. The server refuses stopped/expired/paused shares and withdrawn consent, rounds approximate points, and logs each read. */
export default function ViewShare() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [tracking, setTracking] = useState(false);
  const q = useApiQuery(["share-view", id], () => api.location.latest(id), {
    refetchInterval: tracking ? 5_000 : 30_000,
  });

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) return <Screen><ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} /></Screen>;

  const d = q.data;
  const p = d.latest;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.sm }}>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={d.state === "active" ? "success" : "neutral"} label={t(keyOf("shareState", d.state))} />
            </View>
            {p ? (
              <>
                <Text variant="title">
                  {p.lat.toFixed(d.precision === "precise" ? 5 : 2)}, {p.lng.toFixed(d.precision === "precise" ? 5 : 2)}
                </Text>
                <Text variant="small" color="muted">
                  {t("loc.lastPoint")}: {formatDateTime(p.capturedAt, locale)}
                  {p.accuracy ? ` · ±${Math.round(p.accuracy)} m` : ""}
                </Text>
                <Text variant="small" color="muted">{t(`prec.${d.precision ?? "approximate"}`)}</Text>
                <LocationMap
                  latitude={p.lat}
                  longitude={p.lng}
                  title={t("loc.viewing")}
                  openMapsLabel={t("map.openGoogle")}
                  onOpenMaps={() => {
                    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`)
                      .catch(() => toast.show(t("map.openError"), "danger"));
                  }}
                />
                <Button
                  title={tracking ? t("map.stopTracking") : t("map.track")}
                  variant="secondary"
                  icon="navigation"
                  onPress={() => setTracking((current) => !current)}
                />
              </>
            ) : (
              <Text color="muted">{d.state === "active" ? t("loc.noPoint") : t("loc.notAvailable")}</Text>
            )}
          </View>
        </Card>

        <Notice tone="info">{t("loc.view.note")}</Notice>
      </View>
    </Screen>
  );
}