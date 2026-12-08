import React, { useState } from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import type { OrgScope, SosPreferencesInput } from "@/api/contracts";
import { Badge, Button, Card, EmptyState, ErrorState, Loading, Notice, Row, Screen, Section, SwitchRow, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission } from "@/permissions/useForegroundTracker";
import { fastLocation } from "@/safety/sos";
import { useSafety } from "@/safety/SafetyProvider";
import { env } from "@/config/env";

const SCOPES: OrgScope[] = ["identity", "contact", "location", "medical-details"];
const vipHint = (tier: "free" | "vip", count: number, limit: number) => tier === "free" && count >= limit;

/**
 * Automatic SOS sharing. The person picks the organizations that may receive their SOS; when an SOS is created, the nearest
 * allowed one of each type (inside the chosen radius) gets a request with exactly the details allowed here. Nothing is sent to
 * an organization that is not on this list, and this is never emergency-service dispatch.
 */
export default function OrgSharing() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { prefs, prefsLoading, refreshPrefs } = useSafety();

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const save = useApiMutation((b: SosPreferencesInput) => api.sos.savePreferences(b), {
    invalidate: [["sos-prefs"]],
    onSuccess: () => refreshPrefs(),
  });
  const consent = useApiMutation(
    (granted: boolean) => api.privacy.record({ type: "organization-auto-share", granted, version: env.consentVersion }),
    { invalidate: [["sos-prefs"], ["consents"]], onSuccess: () => refreshPrefs() }
  );
  const nearby = useApiQuery(
    ["nearby-allow", coords?.lat, coords?.lng],
    () => api.organizations.nearby({ lat: coords!.lat, lng: coords!.lng, radiusKm: 50 }),
    { enabled: !!coords }
  );

  if (prefsLoading || !prefs) {
    return (
      <Screen>
        {prefsLoading ? <Loading /> : <ErrorState message={t("err.unknown")} onRetry={refreshPrefs} />}
      </Screen>
    );
  }

  const allowed = prefs.organizations;
  const allowedIds = new Set(allowed.map((o) => o.organizationId));
  const limit = prefs.entitlements.maxAutoShareOrganizations;
  const toInput = (list: { organizationId: string; scopes: OrgScope[] }[]) =>
    list.map((o) => ({ organizationId: o.organizationId, scopes: o.scopes }));

  const findNearby = async () => {
    setLocationNote(null);
    if ((await ensureForegroundPermission()) !== "granted") {
      setLocationNote(t("perm.location.denied"));
      return;
    }
    const point = await fastLocation();
    if (!point) {
      setLocationNote(t("orgShare.noFix"));
      return;
    }
    setCoords({ lat: point.lat, lng: point.lng });
  };

  const toggleScope = (id: string, scope: OrgScope) => {
    const next = toInput(allowed).map((o) =>
      o.organizationId !== id
        ? o
        : { ...o, scopes: o.scopes.includes(scope) ? o.scopes.filter((sc) => sc !== scope) : [...o.scopes, scope] }
    );
    save.mutate({ organizations: next });
  };

  const add = (id: string) =>
    save.mutate({ organizations: [...toInput(allowed), { organizationId: id, scopes: ["identity", "contact", "location"] }] });

  const remove = (id: string) => {
    const next = toInput(allowed).filter((o) => o.organizationId !== id);
    save.mutate({ organizations: next, ...(next.length === 0 ? { autoShareEnabled: false } : {}) });
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info" title={t("orgShare.title")}>{t("orgShare.intro")}</Notice>

        <Card>
          <View style={{ gap: s.sm }}>
            <SwitchRow
              label={t("orgShare.consent")}
              hint={t("orgShare.consent.hint")}
              value={prefs.consents.organizationAutoShare}
              onValueChange={(v) => consent.mutate(v)}
            />
            <SwitchRow
              label={t("orgShare.enable")}
              hint={allowed.length === 0 ? t("orgShare.enable.needOrg") : t("orgShare.enable.hint")}
              value={prefs.autoShareEnabled}
              disabled={!prefs.consents.organizationAutoShare || allowed.length === 0}
              onValueChange={(v) => save.mutate({ autoShareEnabled: v })}
            />
            <View style={{ flexDirection: "row", alignItems: "center", gap: s.sm }}>
              <Button
                title="−"
                variant="secondary"
                disabled={prefs.autoShareRadiusKm <= 1}
                onPress={() => save.mutate({ autoShareRadiusKm: Math.max(1, prefs.autoShareRadiusKm - 5 || 1) })}
              />
              <Text variant="title">{t("orgShare.radius", { n: prefs.autoShareRadiusKm })}</Text>
              <Button
                title="+"
                variant="secondary"
                disabled={prefs.autoShareRadiusKm >= 100}
                onPress={() => save.mutate({ autoShareRadiusKm: Math.min(100, prefs.autoShareRadiusKm + 5) })}
              />
            </View>
          </View>
        </Card>

        <Section title={t("orgShare.allowed", { n: allowed.length, max: limit })}>
          <View style={{ gap: s.sm }}>
            {allowed.length === 0 ? (
              <Card>
                <EmptyState icon="building" title={t("orgShare.none")} body={t("orgShare.none.body")} />
              </Card>
            ) : (
              allowed.map((o) => (
                <Card key={o.organizationId}>
                  <Row
                    icon="building"
                    title={o.name ?? t("sos.org.unknown")}
                    subtitle={o.orgType ? t(`orgType.${o.orgType}`) : null}
                    badge={!o.stillVerified ? <Badge tone="warning" label={t("orgShare.unverified")} /> : undefined}
                    right={<Button title={t("common.remove")} variant="text" onPress={() => remove(o.organizationId)} />}
                  />
                  {SCOPES.map((sc) => (
                    <SwitchRow
                      key={sc}
                      label={t(`scope.${sc}`)}
                      value={o.scopes.includes(sc)}
                      onValueChange={() => toggleScope(o.organizationId, sc)}
                    />
                  ))}
                </Card>
              ))
            )}
            {vipHint(prefs.entitlements.tier, allowed.length, limit) ? (
              <Notice tone="info">{t("orgShare.vipHint")}</Notice>
            ) : null}
          </View>
        </Section>

        <Section title={t("orgShare.add")}>
          {!coords ? (
            <Card>
              <View style={{ gap: s.sm }}>
                <Text variant="small" color="muted">{t("orgShare.add.body")}</Text>
                <Button
                  title={t("orgShare.find")}
                  variant="secondary"
                  icon="mapPin"
                  onPress={() => {
                    void findNearby().catch(() => undefined);
                  }}
                />
                {locationNote ? <Notice tone="warning">{locationNote}</Notice> : null}
              </View>
            </Card>
          ) : nearby.isPending ? (
            <Loading />
          ) : nearby.data?.items.length ? (
            <Card>
              {nearby.data.items.map((o) => (
                <Row
                  key={o.id}
                  icon="building"
                  title={o.name}
                  subtitle={`${o.distanceKm !== undefined ? `${o.distanceKm} km · ` : ""}${t(`orgType.${o.orgType}`)}`}
                  right={
                    allowedIds.has(o.id) ? (
                      <Badge tone="success" label={t("orgShare.added")} />
                    ) : (
                      <Button
                        title={t("orgShare.allow")}
                        variant="secondary"
                        disabled={allowed.length >= limit || save.isPending}
                        onPress={() => add(o.id)}
                      />
                    )
                  }
                />
              ))}
            </Card>
          ) : (
            <Card>
              <EmptyState icon="building" title={t("org.none")} />
            </Card>
          )}
        </Section>

        <Text variant="caption" color="muted">{prefs.notice}</Text>
      </View>
    </Screen>
  );
}