import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, Card, ErrorState, Loading, Row, Screen, Segmented, Text, TextField } from "@/components/ui";
import { PagedList } from "@/components/PagedList";
import { keyOf } from "@/features/shared/status";
import { useApiMutation, useApiQuery, usePaged } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";

type Base = "/(user)/support" | "/(organization)/support";
const CATS = ["account", "safety", "technical", "billing", "other"] as const;

export function SupportList({ base }: { base: Base }) {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const q = usePaged(["support"], (c) => api.support.list(c));

  return (
    <PagedList
      query={q}
      emptyIcon="message"
      emptyTitle={t("sup.empty")}
      header={
        <View style={{ paddingTop: s.md, marginBottom: s.sm }}>
          <Button title={t("sup.new")} icon="plus" onPress={() => router.push(`${base}/new` as never)} />
        </View>
      }
      renderItem={(i) => (
        <Card key={i.id}>
          <Row
            icon="message"
            title={i.subject}
            subtitle={`${t(keyOf("supCat", i.category))} · ${formatDateTime(i.createdAt, locale)}`}
            badge={<Badge tone={i.status === "open" ? "info" : "neutral"} label={t(keyOf("supStatus", i.status))} />}
            onPress={() => router.push({ pathname: `${base}/[id]`, params: { id: i.id } } as never)}
          />
        </Card>
      )}
    />
  );
}

export function SupportNew({ base }: { base: Base }) {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;

  const [category, setCategory] = useState<(typeof CATS)[number]>("technical");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const m = useApiMutation(
    () =>
      api.support.create({
        category,
        subject: subject.trim(),
        ...(message.trim() ? { message: message.trim() } : {}),
      }),
    {
      invalidate: [["support"], ["paged"]],
      onSuccess: (r) => router.replace({ pathname: `${base}/[id]`, params: { id: r.id } } as never),
    }
  );

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Segmented
          value={category}
          onChange={setCategory}
          options={CATS.map((c) => ({ value: c, label: t(`supCat.${c}`) }))}
        />
        <TextField label={t("sup.subject")} value={subject} onChangeText={setSubject} maxLength={200} />
        <TextField
          label={t("sup.message")}
          value={message}
          onChangeText={setMessage}
          multiline
          style={{ minHeight: 120, textAlignVertical: "top" }}
          maxLength={5000}
        />
        <Text variant="caption" color="muted">{t("sup.notEmergency")}</Text>
        <Button
          title={t("sup.submit")}
          loading={m.isPending}
          disabled={subject.trim().length < 2}
          onPress={() => m.mutate(undefined)}
        />
      </View>
    </Screen>
  );
}

export function SupportDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { colors } = theme;
  const { id } = useLocalSearchParams<{ id: string }>();

  const q = useApiQuery(["ticket", id], () => api.support.get(id));
  const [reply, setReply] = useState("");

  const send = useApiMutation(() => api.support.reply(id, reply.trim()), {
    invalidate: [["ticket", id]],
    onSuccess: () => setReply(""),
  });

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) {
    return (
      <Screen>
        <ErrorState message={describeError(q.error, t)} onRetry={() => { void q.refetch(); }} />
      </Screen>
    );
  }

  const d = q.data;

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{d.subject}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone="info" label={t(keyOf("supStatus", d.status))} />
            </View>
          </View>
        </Card>

        {d.messages.map((m) => (
          <View
            key={m.id}
            style={{
              alignSelf: m.from === "you" ? "flex-end" : "flex-start",
              maxWidth: "90%",
              backgroundColor: m.from === "you" ? colors.primarySoft : colors.surface,
              borderRadius: 12,
              padding: s.sm,
              gap: s.xxs ?? 4,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text variant="caption" color="muted">
              {m.from === "you" ? t("sup.you") : t("sup.team")} · {formatDateTime(m.at, locale)}
            </Text>
            <Text>{m.body}</Text>
          </View>
        ))}

        {d.status !== "closed" ? (
          <View style={{ gap: s.sm }}>
            <TextField label={t("sup.reply")} value={reply} onChangeText={setReply} multiline maxLength={5000} />
            <Button
              title={t("common.send")}
              loading={send.isPending}
              disabled={!reply.trim()}
              onPress={() => send.mutate(undefined)}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}