import React, { useCallback, useRef, useState } from "react";
import { Modal, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { api } from "@/api/instance";
import { Badge, Button, Card, ErrorState, Loading, Notice, ProfilePhoto, Screen, Section, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { describeError } from "@/utils/errors-ui";
import { isE164 } from "@/utils/phone";
import { isEmail, isOtp } from "@/utils/validation";

const MAX_PHOTO_DIMENSION = 1600;

const normalizePhone = (value: string | null | undefined) =>
  (value ?? "").trim().replace(/[\s()-]/g, "");

function EditForm({
  initial,
  phone,
  avatarUrl,
  initialEmail,
  emailVerified,
}: {
  initial: string | null | undefined;
  phone: string | null | undefined;
  avatarUrl: string | null;
  initialEmail: string | null | undefined;
  emailVerified: boolean;
}) {
  const { t } = useI18n();
  const theme = useTheme();
  const { colors } = theme;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const safePhone = phone ?? "";
  const safeInitialEmail = initialEmail ?? "";

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initial ?? "");
  const [savedName, setSavedName] = useState(initial ?? "");
  const [email, setEmail] = useState(safeInitialEmail);
  const [savedEmail, setSavedEmail] = useState(safeInitialEmail.trim().toLowerCase());
  const [emailIsVerified, setEmailIsVerified] = useState(Boolean(emailVerified));
  const [otp, setOtp] = useState("");
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [phoneValue, setPhoneValue] = useState(safePhone);
  const [savedPhone, setSavedPhone] = useState(normalizePhone(safePhone));
  const [pendingPhone, setPendingPhone] = useState<string | null>(null);
  const [otpTarget, setOtpTarget] = useState<"email" | "phone">("email");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMessage, setPhotoMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const updateName = useApiMutation((displayName: string) => api.profile.update(displayName), {
    invalidate: [["profile"]],
    onSuccess: (_, displayName) => {
      setName(displayName);
      setSavedName(displayName);
      setEditing(false);
      toast.show(t("common.saved"), "success");
    },
  });

  const requestEmailOtp = useApiMutation((requestedEmail: string) => api.profile.emailRequest(requestedEmail), {
    onSuccess: (_, requestedEmail) => {
      setPendingEmail(requestedEmail);
      setOtp("");
      setOtpTarget("email");
      setOtpModalOpen(true);
      toast.show(t("email.codeSent"), "success");
    },
  });

  const requestPhoneOtp = useApiMutation((requestedPhone: string) => api.profile.phoneRequest(requestedPhone), {
    onSuccess: (_, requestedPhone) => {
      setPendingPhone(requestedPhone);
      setOtp("");
      setOtpTarget("phone");
      setOtpModalOpen(true);
      toast.show(t("profile.phoneCodeSent"), "success");
    },
  });

  const verifyEmailOtp = useApiMutation(
    ({ address, code }: { address: string; code: string }) => api.profile.emailVerify(address, code),
    {
      invalidate: [["profile"]],
      onSuccess: (result) => {
        const nextEmail = result?.email ?? "";
        setEmail(nextEmail);
        setSavedEmail(nextEmail.trim().toLowerCase());
        setEmailIsVerified(true);
        setPendingEmail(null);
        setOtp("");
        setOtpModalOpen(false);
        toast.show(t("email.verified"), "success");
      },
    }
  );

  const verifyPhoneOtp = useApiMutation(
    ({ address, code }: { address: string; code: string }) => api.profile.phoneVerify(address, code),
    {
      invalidate: [["profile"]],
      onSuccess: (result) => {
        const nextPhone = result?.phone ?? "";
        setPhoneValue(nextPhone);
        setSavedPhone(normalizePhone(nextPhone));
        setPendingPhone(null);
        setOtp("");
        setOtpModalOpen(false);
        toast.show(t("profile.phoneVerified"), "success");
      },
    }
  );

  const uploadPhoto = useApiMutation(
    async (asset: { uri: string; name: string; type: string }) => {
      const form = new FormData();
      form.append("file", { uri: asset.uri, name: asset.name, type: asset.type } as unknown as Blob);
      return api.profile.uploadAvatar(form);
    },
    {
      invalidate: [["profile"]],
      silent: true,
      onSuccess: (result) => {
        setPhotoPreview(result?.avatarUrl ?? null);
        setPhotoMessage({ tone: "success", text: t("profile.photoSaved") });
      },
      onError: (error) => {
        setPhotoPreview(null);
        setPhotoMessage({ tone: "danger", text: describeError(error, t) });
      },
    }
  );

  const pickPhoto = async () => {
    setPhotoMessage(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
      });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      const scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(asset.width, asset.height));
      const actions = scale < 1
        ? [{ resize: { width: Math.round(asset.width * scale), height: Math.round(asset.height * scale) } }]
        : [];
      const photo = await ImageManipulator.manipulateAsync(asset.uri, actions, {
        compress: 0.82,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      setPhotoPreview(photo.uri);
      uploadPhoto.mutate({ uri: photo.uri, name: "profile-photo.jpg", type: "image/jpeg" });
    } catch (error) {
      setPhotoMessage({ tone: "danger", text: describeError(error, t) });
    }
  };

  const cancelEdit = () => {
    setName(savedName);
    setPhotoPreview(null);
    setPhotoMessage(null);
    setEditing(false);
  };

  const normalizedEmail = (email ?? "").trim().toLowerCase();
  const normalizedPhone = normalizePhone(phoneValue);
  const isSavedEmail = emailIsVerified && normalizedEmail !== "" && normalizedEmail === savedEmail;
  const isSavedPhone = normalizedPhone !== "" && normalizedPhone === savedPhone;
  const hasNameChanged = (name ?? "").trim().length >= 2 && (name ?? "").trim() !== (savedName ?? "").trim();

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: s.md }}>
              <ProfilePhoto uri={photoPreview ?? avatarUrl} label={t("profile.photo")} size={84} />
              <View style={{ flex: 1, gap: s.xxs ?? 2 }}>
                <Text variant="heading" numberOfLines={1}>
                  {(name ?? "").trim() || initial || t("field.displayName")}
                </Text>
                <Text variant="small" color="muted">{phoneValue}</Text>
              </View>
            </View>

            {!editing ? (
              <Button
                title={t("common.edit")}
                variant="secondary"
                icon="edit"
                onPress={() => setEditing(true)}
              />
            ) : (
              <View style={{ gap: s.sm }}>
                <Text variant="small" color="muted">{t("profile.photoHint")}</Text>
                <Button
                  title={t("profile.photoChoose")}
                  icon="image"
                  variant="secondary"
                  loading={uploadPhoto.isPending}
                  onPress={() => void pickPhoto()}
                />
                {photoMessage ? (
                  <Notice
                    tone={photoMessage.tone}
                    title={photoMessage.tone === "danger" ? t("profile.photoFailed") : undefined}
                  >
                    {photoMessage.text}
                  </Notice>
                ) : null}

                <TextField
                  label={t("field.displayName")}
                  value={name}
                  onChangeText={setName}
                  maxLength={100}
                />

                <View style={{ flexDirection: "row", gap: s.sm }}>
                  <Button
                    title={t("common.cancel")}
                    variant="text"
                    disabled={updateName.isPending}
                    onPress={cancelEdit}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title={t("common.save")}
                    loading={updateName.isPending}
                    disabled={!hasNameChanged}
                    onPress={() => updateName.mutate(name.trim())}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            )}
          </View>
        </Card>

        <Section title={t("field.phone")}>
          <Card>
            <View style={{ gap: s.sm }}>
              <TextField
                label={t("field.phone")}
                value={phoneValue}
                onChangeText={(value) => {
                  setPhoneValue(value);
                  if (pendingPhone && normalizePhone(value) !== pendingPhone) {
                    setPendingPhone(null);
                    setOtp("");
                  }
                }}
                keyboardType="phone-pad"
                autoComplete="tel"
                placeholder="+919876543210"
              />
              <Text variant="small" color="muted">{t("profile.phoneChangeHint")}</Text>
              <Button
                title={pendingPhone === normalizedPhone ? t("auth.otp.resend") : t("auth.otp.request")}
                variant="secondary"
                loading={requestPhoneOtp.isPending}
                disabled={!isE164(normalizedPhone) || isSavedPhone}
                onPress={() => requestPhoneOtp.mutate(normalizedPhone)}
              />
              {pendingPhone === normalizedPhone ? (
                <Button
                  title={t("auth.otp.verify")}
                  variant="text"
                  onPress={() => {
                    setOtpTarget("phone");
                    setOtpModalOpen(true);
                  }}
                />
              ) : null}
            </View>
          </Card>
        </Section>

        <Section title={t("field.email")}>
          <Card>
            <View style={{ gap: s.sm }}>
              {savedEmail ? (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: s.sm }}>
                  <Text style={{ flex: 1 }}>{savedEmail}</Text>
                  <Badge tone="success" label={t("email.verifiedBadge")} />
                </View>
              ) : (
                <Notice tone="info">{t("email.none")}</Notice>
              )}

              {savedEmail && normalizedEmail && !isSavedEmail ? (
                <Notice tone="info">{t("email.changeUnverified")}</Notice>
              ) : null}

              <TextField
                label={t("field.email")}
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  if (pendingEmail && value.trim().toLowerCase() !== pendingEmail) {
                    setPendingEmail(null);
                    setOtp("");
                  }
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
              />

              <Button
                title={pendingEmail === normalizedEmail ? t("auth.otp.resend") : t("auth.otp.request")}
                variant="secondary"
                loading={requestEmailOtp.isPending}
                disabled={!isEmail(normalizedEmail) || isSavedEmail}
                onPress={() => requestEmailOtp.mutate(normalizedEmail)}
              />

              {pendingEmail === normalizedEmail ? (
                <Button
                  title={t("auth.otp.verify")}
                  variant="text"
                  onPress={() => setOtpModalOpen(true)}
                />
              ) : null}
            </View>
          </Card>
        </Section>
      </View>

      <Modal
        visible={otpModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setOtpModalOpen(false)}
        statusBarTranslucent
      >
        <View
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: "center",
            padding: s.xl,
          }}
        >
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: colors.surface,
              borderRadius: r.lg,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              padding: s.xl,
              gap: s.md,
            }}
          >
            <Text variant="title" accessibilityRole="header">{t("auth.otp.title")}</Text>
            <Notice tone="info">
              {otpTarget === "phone" ? t("profile.phoneCodeSent") : t("email.codeSent")}
            </Notice>
            <Text variant="small" color="muted">
              {otpTarget === "phone" ? pendingPhone : pendingEmail}
            </Text>
            <TextField
              label={t("field.otp")}
              value={otp}
              onChangeText={(value) => setOtp(value.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
            />
            <Button
              title={t("auth.otp.verify")}
              loading={otpTarget === "phone" ? verifyPhoneOtp.isPending : verifyEmailOtp.isPending}
              disabled={!isOtp(otp) || (otpTarget === "phone" ? !pendingPhone : !pendingEmail)}
              onPress={() => {
                if (otpTarget === "phone" && pendingPhone) {
                  verifyPhoneOtp.mutate({ address: pendingPhone, code: otp });
                } else if (pendingEmail) {
                  verifyEmailOtp.mutate({ address: pendingEmail, code: otp });
                }
              }}
            />
            <Button
              title={t("common.cancel")}
              variant="text"
              disabled={verifyEmailOtp.isPending || verifyPhoneOtp.isPending}
              onPress={() => setOtpModalOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

export default function EditProfile() {
  const q = useApiQuery(["profile"], () => api.profile.get());
  const { refetch } = q;
  const { t } = useI18n();
  const hasFocused = useRef(false);

  useFocusEffect(useCallback(() => {
    if (hasFocused.current) {
      void refetch();
    } else {
      hasFocused.current = true;
    }
  }, [refetch]));

  if (!q.data && q.isError) {
    return (
      <Screen>
        <ErrorState message={describeError(q.error, t)} onRetry={() => { void q.refetch(); }} />
      </Screen>
    );
  }
  if (!q.data) return <Screen><Loading /></Screen>;

  return (
    <EditForm
      key={JSON.stringify([
        q.data.id ?? "",
        q.data.displayName ?? "",
        q.data.phone ?? "",
        q.data.email ?? "",
        Boolean(q.data.emailVerified),
        q.data.avatarUrl ?? "",
      ])}
      initial={q.data.displayName ?? ""}
      phone={q.data.phone ?? ""}
      avatarUrl={q.data.avatarUrl ?? null}
      initialEmail={q.data.email ?? ""}
      emailVerified={Boolean(q.data.emailVerified)}
    />
  );
}