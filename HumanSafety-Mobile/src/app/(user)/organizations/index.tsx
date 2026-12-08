import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { api } from "@/api/instance";
import type { OrgType } from "@/api/contracts";
import { Badge, Button, Card, Chip, ChipRow, EmptyState, ErrorState, Loading, Notice, Row, Screen, Text } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { currentPoint, ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

const TYPES: (OrgType | "")[] = ["", "hospital", "ambulance", "police", "support-point"];

export default function Nearby() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [perm, setPerm] = useState<"idle" | "denied" | "blocked">("idle");
  const [type, setType] = useState<OrgType | "">("");

  const q = useApiQuery(
    ["nearby", coords?.lat, coords?.lng, type],
    () => api.organizations.nearby({ lat: coords!.lat, lng: coords!.lng, type: type || undefined }),
    { enabled: !!coords }
  );

  const locate = async () => {
    const p = await ensureForegroundPermission();
    if (p !== "granted") return setPerm(p);
    const pt = await currentPoint();
    if (pt) setCoords({ lat: pt.lat, lng: pt.lng });
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("org.disclaimer")}</Notice>

        {!coords ? (
          <Card>
            <View style={{ gap: s.sm }}>
              <Text variant="title">{t("perm.location.title")}</Text>
              <Text color="muted">{t("org.needLocation")}</Text>
              {perm !== "idle" ? (
                <Notice tone="warning">
                  {t(perm === "blocked" ? "perm.location.blocked" : "perm.location.denied")}
                </Notice>
              ) : null}
              <Button
                title={perm === "blocked" ? t("perm.openSettings") : t("perm.enableLocation")}
                onPress={perm === "blocked" ? () => void Linking.openSettings() : locate}
              />
            </View>
          </Card>
        ) : (
          <>
            <ChipRow>
              {TYPES.map((x) => (
                <Chip
                  key={x || "all"}
                  label={x ? t(`orgType.${x}`) : t("notif.all")}
                  selected={type === x}
                  onPress={() => setType(x)}
                />
              ))}
            </ChipRow>

            {q.isPending ? (
              <Loading />
            ) : q.isError ? (
              <ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} />
            ) : q.data.items.length === 0 ? (
              <EmptyState icon="building" title={t("org.none")} />
            ) : (
              <Card>
                {q.data.items.map((o) => (
                  <Row
                    key={o.id}
                    icon="building"
                    title={o.name}
                    subtitle={`${o.distanceKm ?? "?"} km · ${t(`orgType.${o.orgType}`)}${o.availability.updatedAt ? ` · ${t("org.updated")} ${formatDateTime(o.availability.updatedAt, locale)}` : ""}`}
                    badge={
                      <Badge
                        tone={
                          o.availability.state === "available"
                            ? "success"
                            : o.availability.state === "limited"
                              ? "warning"
                              : o.availability.state === "unavailable"
                                ? "danger"
                                : "neutral"
                        }
                        label={t(`avail.${o.availability.state}`)}
                      />
                    }
                    onPress={() => router.push({ pathname: "/(user)/organizations/[id]", params: { id: o.id } })}
                  />
                ))}
              </Card>
            )}

            <Button title={t("common.refresh")} variant="text" icon="refresh" onPress={locate} />
          </>
        )}
      </View>
    </Screen>
  );
}