import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, TextField } from "@/components/ui";
import { PhoneField } from "@/components/forms/PhoneField";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { buildE164, isE164 } from "@/utils/phone";

/** Manual entry only: the address book is never read or uploaded. */
export default function AddContact() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [cc, setCc] = useState("+91");
  const [number, setNumber] = useState("");
  const [email, setEmail] = useState("");
  const phone = buildE164(cc, number);

  const m = useApiMutation(
    () =>
      api.contacts.create({
        name: name.trim(),
        phone,
        email: email.trim().toLowerCase() || undefined,
        relationship: relationship.trim() || undefined,
      }),
    {
      invalidate: [["contacts"], ["paged"]],
      onSuccess: (r) => {
        toast.show(
          r.emailDelivery === "queued"
            ? t("contacts.added.email")
            : r.registeredUser
              ? t("contacts.added.registered")
              : t("contacts.added.external"),
          "success"
        );
        router.back();
      },
    }
  );

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <TextField label={t("field.name")} value={name} onChangeText={setName} maxLength={100} />
        <TextField label={t("field.relationship")} value={relationship} onChangeText={setRelationship} maxLength={100} />
        <PhoneField countryCode={cc} onCountryCode={setCc} number={number} onNumber={setNumber} />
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
        <Notice tone="info">{t("contacts.add.note")}</Notice>
        <Button
          title={t("contacts.add")}
          loading={m.isPending}
          disabled={name.trim().length < 2 || !isE164(phone)}
          onPress={() => m.mutate(undefined)}
        />
      </View>
    </Screen>
  );
}