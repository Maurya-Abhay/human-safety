import React from "react";
import { View } from "react-native";
import { Redirect, router } from "expo-router";
import { Badge, Button, Card, Notice, Row, Screen, Text } from "@/components/ui";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

/** Server-returned memberships decide what can be chosen. Local role strings are never trusted. */
export default function WorkspaceChooser() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { status, memberships, chooseWorkspace, setIntent, signOut, workspace } = useAuth();

  if (status === "signedOut") return <Redirect href="/(auth)/welcome" />;
  if (workspace) return <Redirect href="/" />;

  const personal = () => {
    setIntent("user");
    chooseWorkspace({ kind: "user" });
    router.replace("/");
  };

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.xs }}>
        <Text variant="heading">{t("workspace.title")}</Text>
      </View>

      <View style={{ marginTop: s.lg, gap: s.md }}>
        {memberships.length === 0 ? (
          <Notice tone="warning" title={t("workspace.none.title")}>
            {t("workspace.none.body")}
          </Notice>
        ) : (
          memberships.map((m) => (
            <Card key={m.organizationId}>
              <Row
                title={m.name}
                subtitle={`${t(`orgType.${m.orgType}`)} · ${t(`role.${m.role}`)}`}
                icon="building"
                badge={
                  <Badge
                    tone={m.verified ? "success" : "warning"}
                    label={m.verified ? t("org.verified") : t("org.notVerified")}
                  />
                }
                onPress={() => {
                  chooseWorkspace({ kind: "org", orgId: m.organizationId });
                  router.replace("/");
                }}
              />
            </Card>
          ))
        )}
      </View>

      <View style={{ marginTop: s.xl, gap: s.sm }}>
        <Button title={t("workspace.personal")} variant="secondary" onPress={personal} />
        <Button title={t("common.signOut")} variant="text" onPress={signOut} />
      </View>
    </Screen>
  );
}