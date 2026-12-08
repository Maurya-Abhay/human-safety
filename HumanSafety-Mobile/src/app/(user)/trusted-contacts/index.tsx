import React from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, Notice, Row } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { useApiQuery, usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { keyOf } from "@/features/shared/status";

export default function Contacts() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const q = usePaged(["contacts"], (c) => api.contacts.list(c));
  const incoming = useApiQuery(["contacts-incoming", "invited"], () => api.contacts.incoming("invited"));

  return (
    <PagedList
      query={q}
      emptyIcon="heart"
      emptyTitle={t("contacts.empty.title")}
      emptyBody={t("contacts.empty.body")}
      header={
        <View style={{ paddingTop: s.md, gap: s.sm, marginBottom: s.sm }}>
          <Notice tone="info">{t("contacts.consentNote")}</Notice>
          <Button
            title={t("contacts.add")}
            icon="plus"
            onPress={() => router.push("/(user)/trusted-contacts/add")}
          />
          <Button
            title={`${t("contacts.incoming")}${incoming.data?.items.length ? ` (${incoming.data.items.length})` : ""}`}
            variant="secondary"
            onPress={() => router.push("/(user)/trusted-contacts/incoming")}
          />
        </View>
      }
      renderItem={(c) => (
        <Card key={c.id}>
          <Row
            icon="heart"
            title={c.name}
            subtitle={`${c.relationship} · ${c.registeredUser ? t("contacts.registered") : t("contacts.external")}${c.email ? ` · ${c.email}` : ""}`}
            badge={
              <Badge
                tone={c.state === "active" ? "success" : c.state === "invited" ? "warning" : "neutral"}
                label={t(keyOf("contacts.state", c.state))}
              />
            }
            onPress={() =>
              router.push({
                pathname: "/(user)/trusted-contacts/[id]",
                params: {
                  id: c.id,
                  name: c.name,
                  relationship: c.relationship,
                  state: c.state,
                  registered: c.registeredUser ? "1" : "0",
                  email: c.email ?? "",
                  emailConsent: c.emailConsent ? "1" : "0",
                },
              })
            }
          />
        </Card>
      )}
    />
  );
}