import React, { useRef, useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/instance";
import { env } from "@/config/env";
import { Button, Loading, Notice, Text, TextField } from "@/components/ui";
import { useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { font as tokenFont, radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";

export default function Chat() {
  const { t } = useI18n();
  const theme = useTheme();
  const colors = theme.colors;
  const s = theme.spacing ?? tokenSpacing;
  const r = theme.radius ?? tokenRadius;
  const f = theme.font ?? tokenFont;
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();

  const convo = useApiQuery(["ai", id], () => api.ai.get(id));
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const send = async () => {
    const message = text.trim();
    if (!message || pending) return;
    setError(null);
    setPending(message);
    setText("");
    try {
      const res = await api.ai.send(id, message);
      setNotice(res.safetyNotice);
      await qc.invalidateQueries({ queryKey: ["u"] });
      await convo.refetch();
    } catch (e) {
      setError(describeError(e, t));
      setText(message); // keep the draft; no fabricated reply
    } finally {
      setPending(null);
    }
  };

  if (convo.isPending) return <Loading />;

  const messages = (convo.data?.messages ?? []).filter((m) => m.role !== "system");

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: s.md }}>
        <Notice tone="warning">
          {`${t("ai.urgent")} `}
          <Text
            variant="small"
            color="warning"
            style={{ fontFamily: f.b }}
            onPress={() => void Linking.openURL(`tel:${env.emergencyNumber}`)}
          >
            {t("sos.callNumber", { n: env.emergencyNumber })}
          </Text>
        </Notice>
      </View>

      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: s.lg, gap: s.sm }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <View
              key={m.id}
              style={{
                alignSelf: isUser ? "flex-end" : "flex-start",
                maxWidth: "88%",
                backgroundColor: isUser ? colors.primary : colors.surface,
                borderRadius: r.md,
                padding: s.md,
                borderWidth: isUser ? 0 : 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ color: isUser ? colors.textOnPrimary : colors.text }}>{m.content}</Text>
            </View>
          );
        })}

        {pending ? (
          <View
            style={{
              alignSelf: "flex-end",
              maxWidth: "88%",
              backgroundColor: colors.primary,
              opacity: 0.65,
              borderRadius: r.md,
              padding: s.md,
            }}
          >
            <Text style={{ color: colors.textOnPrimary }}>{pending}</Text>
          </View>
        ) : null}

        {pending ? <Loading /> : null}
        {notice ? <Text variant="caption" color="muted">{notice}</Text> : null}
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </ScrollView>

      <View
        style={{
          padding: s.md,
          gap: s.sm,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <TextField
          label={t("ai.message")}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={5000}
          style={{ maxHeight: 120 }}
        />
        <Button title={t("common.send")} icon="send" loading={!!pending} disabled={!text.trim()} onPress={send} />
      </View>
    </View>
  );
}