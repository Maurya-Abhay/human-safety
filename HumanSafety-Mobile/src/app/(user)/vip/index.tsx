import React, { useCallback, useEffect } from "react";
import { AppState, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/instance";
import type { Entitlements } from "@/api/contracts";
import { Badge, Button, Card, ErrorState, Loading, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { keyOf } from "@/features/shared/status";
import { useI18n } from "@/localization/I18nProvider";
import type { TKey } from "@/localization/en";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime, formatMoney } from "@/utils/format";

const ROWS: { key: keyof Entitlements; label: TKey; unit?: TKey }[] = [
  { key: "maxTrustedContacts", label: "vip.row.contacts" },
  { key: "maxAutoShareOrganizations", label: "vip.row.orgs" },
  { key: "maxOrganizationsPerSos", label: "vip.row.orgsPerSos" },
  { key: "maxActiveLocationShares", label: "vip.row.shares" },
  { key: "maxLocationShareHours", label: "vip.row.shareHours" },
  { key: "maxOwnedFamilies", label: "vip.row.families" },
  { key: "aiMessagesPerDay", label: "vip.row.ai" },
  { key: "dataExportsPerDay", label: "vip.row.exports" },
  { key: "customSosMessage", label: "vip.row.custom" },
  { key: "prioritySupport", label: "vip.row.priority" },
];

/** VIP: more capacity and convenience. Essential safety (SOS, alerts, detection, check-ins) is the same for everyone. */
export default function Vip() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const qc = useQueryClient();

  const profile = useApiQuery(["profile"], () => api.profile.get());
  const plans = useApiQuery(["plans"], () => api.billing.plans());
  const subs = useApiQuery(["subs"], () => api.billing.subscriptions());
  const ent = useApiQuery(["entitlements"], () => api.billing.entitlements());

  const refresh = useCallback(() => {
    void qc.invalidateQueries();
  }, [qc]);

  // Coming back from the payment page: the server activates VIP when Razorpay confirms the payment, so re-read it.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const subscribe = useApiMutation((planId: string) => api.billing.subscribe(planId), {
    onSuccess: async (res) => {
      if (res.checkoutUrl) {
        await WebBrowser.openBrowserAsync(res.checkoutUrl);
        refresh();
      }
    },
  });

  if (plans.isPending || profile.isPending || ent.isPending) return <Screen><Loading /></Screen>;
  if (plans.isError || ent.isError) {
    return (
      <Screen>
        <ErrorState
          message={describeError(plans.error ?? ent.error, t)}
          onRetry={() => {
            void plans.refetch();
            void ent.refetch();
          }}
        />
      </Screen>
    );
  }

  const vip = profile.data?.vipActive;
  const cell = (e: Entitlements, k: keyof Entitlements) =>
    typeof e[k] === "boolean" ? (e[k] ? "✓" : "—") : String(e[k]);

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{t("vip.title")}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={vip ? "success" : "neutral"} label={vip ? t("vip.active") : t("vip.free")} />
            </View>
          </View>
        </Card>

        <Notice tone="success" title={t("vip.safetyFree.title")}>{t("vip.safetyFree")}</Notice>

        <Section title={t("vip.compare")}>
          <Card>
            <View style={{ gap: s.xs }}>
              <View style={{ flexDirection: "row" }}>
                <Text variant="label" style={{ flex: 2 }}>{" "}</Text>
                <Text variant="label" style={{ flex: 1, textAlign: "center" }}>{t("vip.free")}</Text>
                <Text variant="label" style={{ flex: 1, textAlign: "center" }}>VIP</Text>
              </View>
              {ROWS.map((r) => (
                <View key={r.key} style={{ flexDirection: "row", alignItems: "center", paddingVertical: s.xs }}>
                  <Text style={{ flex: 2 }}>{t(r.label)}</Text>
                  <Text style={{ flex: 1, textAlign: "center" }} color="muted">{cell(ent.data.free, r.key)}</Text>
                  <Text style={{ flex: 1, textAlign: "center", fontFamily: f.b }} color="primary">{cell(ent.data.vip, r.key)}</Text>
                </View>
              ))}
            </View>
          </Card>
        </Section>

        <Section title={t("vip.plans")}>
          <View style={{ gap: s.sm }}>
            {plans.data.items.length ? (
              plans.data.items.map((p) => (
                <Card key={p.id}>
                  <View style={{ gap: s.xs }}>
                    <Text variant="title">{p.name}</Text>
                    <Text>{formatMoney(p.amountPaise, p.currency, locale)} / {p.billingInterval}</Text>
                    {p.benefits.map((b) => <Row key={b} icon="check" title={b} />)}
                    {!p.available || p.billingInterval === "one-time" ? (
                      <View style={{ alignSelf: "flex-start", marginTop: s.xs }}>
                        <Badge tone="neutral" label={t("vip.unavailable")} />
                      </View>
                    ) : vip ? (
                      <View style={{ alignSelf: "flex-start", marginTop: s.xs }}>
                        <Badge tone="success" label={t("vip.active")} />
                      </View>
                    ) : (
                      <View style={{ marginTop: s.xs }}>
                        <Button
                          title={t("vip.subscribe")}
                          icon="star"
                          loading={subscribe.isPending}
                          onPress={() => subscribe.mutate(p.id)}
                        />
                      </View>
                    )}
                  </View>
                </Card>
              ))
            ) : (
              <Text color="muted">{t("vip.noPlans")}</Text>
            )}
            <Text variant="caption" color="muted">{t("vip.payNote")}</Text>
            {!vip ? <Button title={t("vip.paidRefresh")} variant="text" onPress={refresh} /> : null}
          </View>
        </Section>

        {subs.data?.items.length ? (
          <Section title={t("vip.subscriptions")}>
            <Card>
              {subs.data.items.map((item) => (
                <Row
                  key={item.id}
                  icon="star"
                  title={t(keyOf("vipStatus", item.status.toLowerCase().replace(/-/g, "_")))}
                  subtitle={item.currentPeriodEnd ? `${t("vip.until")} ${formatDateTime(item.currentPeriodEnd, locale)}` : undefined}
                />
              ))}
            </Card>
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}