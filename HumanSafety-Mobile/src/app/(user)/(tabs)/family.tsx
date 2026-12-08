import React from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, EmptyState, Loading, Row, Screen, Section } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

export default function FamilyTab() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const families = useApiQuery(["families"], () => api.families.list());
  const invites = useApiQuery(["family-incoming"], () => api.families.incoming());

  return (
    <Screen>
      <View style={{ paddingTop: s.sm, gap: s.md }}>
        {invites.data?.items.length ? (
          <Card onPress={() => router.push("/(user)/family/invitations")} accessibilityLabel={t("family.invitations")}>
            <Row
              title={t("family.invitations")}
              subtitle={t("family.invitations.count", { n: invites.data.items.length })}
              icon="mail"
            />
          </Card>
        ) : null}

        <Button
          title={t("famlink.join")}
          icon="users"
          variant="secondary"
          onPress={() => router.push("/(user)/family/join")}
        />

        <Section
          title={t("family.yours")}
          action={<Button title={t("family.create")} variant="text" onPress={() => router.push("/(user)/family/create")} />}
        >
          {families.isPending ? (
            <Loading />
          ) : families.data?.items.length ? (
            <Card>
              {families.data.items.map((f) => (
                <Row
                  key={f.id}
                  title={f.name}
                  subtitle={t(`role.${f.myRole}`)}
                  icon="users"
                  onPress={() => router.push({ pathname: "/(user)/family/[id]", params: { id: f.id } })}
                />
              ))}
            </Card>
          ) : (
            <Card>
              <EmptyState icon="users" title={t("family.empty.title")} body={t("family.empty.body")} />
            </Card>
          )}
        </Section>

        <Card onPress={() => router.push("/(user)/trusted-contacts")} accessibilityLabel={t("contacts.title")}>
          <Row
            title={t("contacts.title")}
            subtitle={t("family.contactsHint")}
            icon="heart"
            badge={<Badge label={t("family.noAutoShare")} tone="info" />}
          />
        </Card>
      </View>
    </Screen>
  );
}