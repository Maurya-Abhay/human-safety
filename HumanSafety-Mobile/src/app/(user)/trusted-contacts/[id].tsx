import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Badge, Button, ConfirmDialog, Notice, Screen, Text, TextField } from "@/components/ui";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { keyOf } from "@/features/shared/status";

export default function ContactDetail() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const p = useLocalSearchParams<{
    id: string;
    name: string;
    relationship: string;
    state: string;
    registered: string;
    email?: string;
    emailConsent?: string;
  }>();

  const [name, setName] = useState(p.name ?? "");
  const [rel, setRel] = useState(p.relationship ?? "");
  const [email, setEmail] = useState(p.email ?? "");
  const [emailConsent, setEmailConsent] = useState(p.emailConsent === "1");
  const [confirm, setConfirm] = useState<null | "remove" | "activate">(null);
  const [reason, setReason] = useState("");

  const inv = [["contacts"], ["paged"]];

  const save = useApiMutation(
    () =>
      api.contacts.update(p.id, {
        name: name.trim(),
        relationship: rel.trim(),
        email: email.trim().toLowerCase() || null,
      }),
    {
      invalidate: inv,
      onSuccess: (result) => {
        setEmailConsent(result.emailConsent);
        toast.show(result.emailDelivery === "queued" ? t("contacts.inviteQueued") : t("common.saved"), "success");
      },
    }
  );

  const resendEmail = useApiMutation(() => api.contacts.resendEmailInvitation(p.id), {
    invalidate: inv,
    onSuccess: () => toast.show(t("contacts.inviteQueued"), "success"),
  });

  const remove = useApiMutation(() => api.contacts.remove(p.id), {
    invalidate: inv,
    onSuccess: () => router.back(),
  });

  const activate = useApiMutation((r: string) => api.contacts.activate(p.id, r), {
    invalidate: inv,
    onSuccess: () => {
      setConfirm(null);
      router.back();
    },
  });

  const external = p.registered !== "1";

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <View style={{ alignSelf: "flex-start" }}>
          <Badge tone={p.state === "active" ? "success" : "warning"} label={t(keyOf("contacts.state", p.state ?? "invited"))} />
        </View>

        {p.state === "invited" ? (
          <Notice tone="warning">{external ? t("contacts.pending.external") : t("contacts.pending.registered")}</Notice>
        ) : null}

        <TextField label={t("field.name")} value={name} onChangeText={setName} maxLength={100} />
        <TextField label={t("field.relationship")} value={rel} onChangeText={setRel} maxLength={100} />
        <TextField
          label={t("contacts.email")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          maxLength={254}
        />

        {emailConsent ? (
          <Notice tone="success">{t("contacts.emailConfirmed")}</Notice>
        ) : email ? (
          <Notice tone="info">{t("contacts.emailPending")}</Notice>
        ) : null}

        <Button
          title={t("common.save")}
          loading={save.isPending}
          disabled={name.trim().length < 2}
          onPress={() => save.mutate(undefined)}
        />

        {email && !emailConsent && p.state !== "removed" ? (
          <Button
            title={t("contacts.resendInvite")}
            variant="secondary"
            loading={resendEmail.isPending}
            onPress={() => resendEmail.mutate(undefined)}
          />
        ) : null}

        {p.state === "invited" && external ? (
          <Button title={t("contacts.activate")} variant="secondary" onPress={() => setConfirm("activate")} />
        ) : null}

        <Button title={t("contacts.remove")} variant="text" onPress={() => setConfirm("remove")} />
        <Text variant="caption" color="muted">{t("contacts.remove.note")}</Text>
      </View>

      <ConfirmDialog
        visible={confirm === "remove"}
        title={t("contacts.remove")}
        message={t("contacts.remove.body")}
        confirmLabel={t("contacts.remove")}
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => remove.mutate(undefined)}
      />

      <ConfirmDialog
        visible={confirm === "activate"}
        title={t("contacts.activate")}
        message={t("contacts.activate.body")}
        confirmLabel={t("contacts.activate.confirm")}
        loading={activate.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => reason.trim().length >= 5 && activate.mutate(reason.trim())}
      >
        <TextField label={t("contacts.activate.reason")} value={reason} onChangeText={setReason} maxLength={300} />
      </ConfirmDialog>
    </Screen>
  );
}