import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { env } from "@/config/env";
import { Button, Card, ConfirmDialog, Loading, Notice, Row, Screen, Text } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { useApiMutation, useApiQuery, usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";

export default function AssistantHome() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const status = useApiQuery(["ai-status"], () => api.ai.status());
  const consents = useApiQuery(["consents"], () => api.privacy.consents());
  const list = usePaged(["ai-conversations"], (c) => api.ai.list(c), status.data?.available === true);
  const [del, setDel] = useState<string | null>(null);

  const grant = useApiMutation(
    () => api.privacy.record({ type: "ai-assistant", version: env.consentVersion, granted: true }),
    { invalidate: [["consents"]] }
  );
  const create = useApiMutation(() => api.ai.create(), {
    invalidate: [["paged"]],
    onSuccess: (r) => router.push({ pathname: "/(user)/assistant/[id]", params: { id: r.id } }),
  });
  const remove = useApiMutation((id: string) => api.ai.remove(id), {
    invalidate: [["paged"]],
    onSuccess: () => setDel(null),
  });

  if (status.isPending || consents.isPending) return <Screen><Loading /></Screen>;

  // No invented answers: if the backend reports the assistant is unavailable, say so and offer the real alternatives.
  if (!status.data?.available) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md }}>
          <Notice tone="warning" title={t("ai.unavailable.title")}>
            {t("ai.unavailable.body")}
          </Notice>
        </View>
      </Screen>
    );
  }

  if (consents.data?.current["ai-assistant"]?.granted !== true) {
    return (
      <Screen>
        <View style={{ paddingTop: s.md, gap: s.md }}>
          <Text variant="heading">{t("ai.consent.title")}</Text>
          <Card>
            <Text>{t("ai.consent.body")}</Text>
          </Card>
          <Notice tone="info">{t("ai.limits")}</Notice>
          <Button title={t("ai.consent.agree")} loading={grant.isPending} onPress={() => grant.mutate(undefined)} />
        </View>
      </Screen>
    );
  }

  return (
    <>
      <PagedList
        query={list}
        emptyIcon="bot"
        emptyTitle={t("ai.empty")}
        header={
          <View style={{ gap: s.sm, marginBottom: s.sm }}>
            <Notice tone="warning">{t("ai.limits")}</Notice>
            <Button title={t("ai.new")} icon="plus" loading={create.isPending} onPress={() => create.mutate(undefined)} />
          </View>
        }
        renderItem={(c) => (
          <Card key={c.id}>
            <Row
              icon="message"
              title={c.title ?? t("ai.untitled")}
              subtitle={formatDateTime(c.createdAt, locale)}
              onPress={() => router.push({ pathname: "/(user)/assistant/[id]", params: { id: c.id } })}
              right={<Button title={t("common.delete")} variant="text" onPress={() => setDel(c.id)} />}
            />
          </Card>
        )}
      />

      <ConfirmDialog
        visible={!!del}
        title={t("ai.delete")}
        message={t("ai.delete.body")}
        confirmLabel={t("common.delete")}
        destructive
        loading={remove.isPending}
        onCancel={() => setDel(null)}
        onConfirm={() => del && remove.mutate(del)}
      />
    </>
  );
}