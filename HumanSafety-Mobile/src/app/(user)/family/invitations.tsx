import React from "react";
import { View } from "react-native";
import { api } from "@/api/instance";
import { Button, Card, EmptyState, Loading, Screen, Text } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";

export default function FamilyInvitations() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const q = useApiQuery(["family-incoming"], () => api.families.incoming());
  const inv = [["family-incoming"], ["families"]];
  const accept = useApiMutation((id: string) => api.families.accept(id), { invalidate: inv });
  const decline = useApiMutation((id: string) => api.families.decline(id), { invalidate: inv });

  if (q.isPending) return <Screen><Loading /></Screen>;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        {q.data?.items.length ? (
          q.data.items.map((i) => (
            <Card key={i.id}>
              <View style={{ gap: s.sm }}>
                <Text variant="title">{i.familyName}</Text>
                <Text variant="small" color="muted">{t(`role.${i.role}`)} · {t("family.expires")}: {formatDateTime(i.expiresAt, locale)}</Text>
                <Text variant="caption" color="muted">{t("family.noAutoShare.long")}</Text>
                <Button title={t("common.accept")} loading={accept.isPending} onPress={() => accept.mutate(i.id)} />
                <Button title={t("common.decline")} variant="secondary" loading={decline.isPending} onPress={() => decline.mutate(i.id)} />
              </View>
            </Card>
          ))
        ) : (
          <EmptyState icon="mail" title={t("family.invitations.empty")} />
        )}
      </View>
    </Screen>
  );
}