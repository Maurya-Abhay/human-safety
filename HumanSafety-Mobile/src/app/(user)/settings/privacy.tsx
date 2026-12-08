import React, { useState } from "react";
import { Share, View } from "react-native";
import { api } from "@/api/instance";
import type { ConsentType } from "@/api/contracts";
import { Badge, Button, Card, ConfirmDialog, Loading, Notice, Row, Screen, Section, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { env } from "@/config/env";
import { formatDateTime } from "@/utils/format";
import { keyOf } from "@/features/shared/status";

const TOGGLES: ConsentType[] = [
  "location-sharing",
  "family-location-sharing",
  "family-emergency-alerts",
  "emergency-contact-alerts",
  "device-events",
  "medical-details-sharing",
  "ai-assistant",
  "voice-emergency-calls",
  "peer-support",
  "peer-support-location",
];

export default function Privacy() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const consents = useApiQuery(["consents"], () => api.privacy.consents());
  const requests = useApiQuery(["privacy-requests"], () => api.privacy.requests());
  const [dialog, setDialog] = useState<null | { kind: "export" | "deletion" } | { kind: "download"; id: string }>(null);
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");

  const close = () => {
    setDialog(null);
    setPassword("");
    setReason("");
  };

  const record = useApiMutation(
    (v: { type: ConsentType; granted: boolean }) => api.privacy.record({ ...v, version: env.consentVersion }),
    { invalidate: [["consents"], ["sos-prefs"]] }
  );

  const create = useApiMutation(
    (v: { type: "export" | "deletion" }) =>
      api.privacy.createRequest({ type: v.type, password, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
    {
      invalidate: [["privacy-requests"]],
      onSuccess: () => {
        toast.show(t("privacy.requested"), "success");
        close();
      },
    }
  );

  const cancel = useApiMutation((id: string) => api.privacy.cancelRequest(id), { invalidate: [["privacy-requests"]] });
  const download = useApiMutation((id: string) => api.privacy.download(id, password), {
    onSuccess: async (data) => {
      close();
      await Share.share({ message: JSON.stringify(data, null, 2), title: "HumanSafety export" });
    },
  });

  if (consents.isPending) return <Screen><Loading /></Screen>;
  const cur = consents.data?.current ?? {};

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("privacy.consent.note")}</Notice>

        <Card>
          {TOGGLES.map((c) => (
            <SwitchRow
              key={c}
              label={t(`consent.${c}`)}
              hint={cur[c] ? `${t("privacy.recorded")} ${formatDateTime(cur[c]!.at, locale)}` : undefined}
              value={cur[c]?.granted === true}
              onValueChange={(v) => record.mutate({ type: c, granted: v })}
            />
          ))}
        </Card>

        <Text variant="caption" color="muted">{t("privacy.consent.family-emergency-alerts")}</Text>

        <Section title={t("privacy.yourData")}>
          <View style={{ gap: s.sm }}>
            <Button title={t("privacy.export")} variant="secondary" onPress={() => setDialog({ kind: "export" })} />
            <Button title={t("privacy.delete")} variant="destructive" onPress={() => setDialog({ kind: "deletion" })} />

            {requests.data?.items.length ? (
              <Card>
                {requests.data.items.map((r) => (
                  <Row
                    key={r.id}
                    icon="file"
                    title={t(`privacyType.${r.type}`)}
                    subtitle={formatDateTime(r.createdAt, locale)}
                    badge={
                      <Badge
                        tone={r.state === "ready" || r.state === "completed" ? "success" : r.state === "rejected" ? "danger" : "info"}
                        label={t(keyOf("privacyState", r.state))}
                      />
                    }
                    right={
                      r.type === "export" && r.state === "ready" ? (
                        <Button title={t("privacy.download")} variant="text" onPress={() => setDialog({ kind: "download", id: r.id })} />
                      ) : r.state === "requested" || r.state === "in-review" ? (
                        <Button title={t("common.cancel")} variant="text" onPress={() => cancel.mutate(r.id)} />
                      ) : undefined
                    }
                  />
                ))}
              </Card>
            ) : null}

            <Text variant="caption" color="muted">{t("privacy.delete.note")}</Text>
          </View>
        </Section>
      </View>

      <ConfirmDialog
        visible={dialog?.kind === "export" || dialog?.kind === "deletion"}
        title={dialog?.kind === "deletion" ? t("privacy.delete") : t("privacy.export")}
        message={dialog?.kind === "deletion" ? t("privacy.delete.body") : t("privacy.export.body")}
        confirmLabel={t("common.confirm")}
        destructive={dialog?.kind === "deletion"}
        loading={create.isPending}
        onCancel={close}
        onConfirm={() =>
          (dialog?.kind === "export" || dialog?.kind === "deletion") && password && create.mutate({ type: dialog.kind })
        }
      >
        <TextField label={t("field.password")} value={password} onChangeText={setPassword} secure />
        {dialog?.kind === "deletion" ? (
          <TextField label={t("privacy.reason")} value={reason} onChangeText={setReason} />
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        visible={dialog?.kind === "download"}
        title={t("privacy.download")}
        message={t("privacy.download.body")}
        confirmLabel={t("privacy.download")}
        loading={download.isPending}
        onCancel={close}
        onConfirm={() => dialog?.kind === "download" && password && download.mutate(dialog.id)}
      >
        <TextField label={t("field.password")} value={password} onChangeText={setPassword} secure />
      </ConfirmDialog>
    </Screen>
  );
}