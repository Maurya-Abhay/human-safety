import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { api } from "@/api/instance";
import { Badge, Button, Card, ErrorState, Loading, Notice, Row, Screen, Section, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";
import { keyOf } from "@/features/shared/status";

const MAX_BYTES = 4 * 1024 * 1024; // backend MAX_ATTACHMENT_BYTES; the server still validates type (magic bytes) and scans
const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export default function IncidentDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id } = useLocalSearchParams<{ id: string }>();

  const q = useApiQuery(["incident", id], () => api.incidents.get(id));
  const [info, setInfo] = useState("");
  const [uploadMsg, setUploadMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const addInfo = useApiMutation(
    (text: string) => api.incidents.addInfo(id, text),
    { invalidate: [["incident", id], ["incidents"], ["paged"]], onSuccess: () => setInfo("") }
  );

  const upload = useApiMutation(
    async (f: { uri: string; name: string; type: string }) => {
      const form = new FormData();
      form.append("file", { uri: f.uri, name: f.name, type: f.type } as unknown as Blob);
      return api.incidents.attach(id, form);
    },
    { silent: true, onSuccess: (r) => setUploadMsg({ tone: "success", text: t("inc.attach.ok", { name: r.filename }) }) }
  );

  const failed = upload.error ? describeError(upload.error, t) : null;

  const pick = async (kind: "photo" | "file") => {
    setUploadMsg(null);
    let asset: { uri: string; name: string; type: string; size?: number } | null = null;
    if (kind === "photo") {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsMultipleSelection: false });
      const a = r.assets?.[0];
      if (!r.canceled && a) asset = { uri: a.uri, name: a.fileName ?? "photo.jpg", type: a.mimeType ?? "image/jpeg", size: a.fileSize };
    } else {
      const r = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true });
      const a = r.assets?.[0];
      if (!r.canceled && a) asset = { uri: a.uri, name: a.name, type: a.mimeType ?? "application/pdf", size: a.size };
    }
    if (!asset) return;
    if (!TYPES.includes(asset.type)) return setUploadMsg({ tone: "danger", text: t("inc.attach.type") });
    if (asset.size && asset.size > MAX_BYTES) return setUploadMsg({ tone: "danger", text: t("inc.attach.size") });
    upload.mutate(asset);
  };

  if (q.isPending) return <Screen><Loading /></Screen>;
  if (q.isError) return <Screen><ErrorState message={describeError(q.error, t)} onRetry={() => q.refetch()} /></Screen>;

  const i = q.data;
  const closed = i.status === "resolved" || i.status === "dismissed";

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{t(keyOf("incCat", i.category))}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={i.needsInformation ? "warning" : closed ? "success" : "info"} label={t(keyOf("incState", i.status))} />
            </View>
            <Text variant="small" color="muted">{formatDateTime(i.createdAt, locale)}</Text>
            <Text>{i.description}</Text>
            {i.outcome ? <Text variant="small">{t("inc.outcome")}: {i.outcome}</Text> : null}
          </View>
        </Card>

        {i.needsInformation ? (
          <Card>
            <View style={{ gap: s.sm }}>
              <Notice tone="warning">{t("inc.needsInfo")}</Notice>
              <TextField
                label={t("inc.addInfo")}
                value={info}
                onChangeText={setInfo}
                multiline
                style={{ minHeight: 90, textAlignVertical: "top" }}
                maxLength={5000}
              />
              <Button title={t("common.send")} loading={addInfo.isPending} disabled={info.trim().length < 5} onPress={() => addInfo.mutate(info.trim())} />
            </View>
          </Card>
        ) : null}

        {i.additionalInformation.length ? (
          <Section title={t("inc.additional")}>
            <Card>
              {i.additionalInformation.map((a, n) => (
                <Row key={n} title={a.text} subtitle={formatDateTime(a.at, locale)} />
              ))}
            </Card>
          </Section>
        ) : null}

        {!closed ? (
          <Section title={t("inc.attachments")}>
            <View style={{ gap: s.sm }}>
              <Text variant="small" color="muted">{t("inc.attach.rules")}</Text>
              <Button title={t("inc.attach.photo")} variant="secondary" icon="image" loading={upload.isPending} onPress={() => void pick("photo")} />
              <Button title={t("inc.attach.file")} variant="secondary" icon="paperclip" loading={upload.isPending} onPress={() => void pick("file")} />
              {uploadMsg ? (
                <Notice tone={uploadMsg.tone}>{uploadMsg.text}</Notice>
              ) : failed ? (
                <Notice tone="danger" title={t("inc.attach.failed")}>{failed}</Notice>
              ) : null}
            </View>
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}