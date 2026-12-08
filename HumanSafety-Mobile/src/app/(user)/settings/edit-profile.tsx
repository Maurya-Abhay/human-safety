import React, { useState } from "react";
import { Modal, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { api } from "@/api/instance";
import { Badge, Button, Card, ErrorState, Loading, Notice, ProfilePhoto, Row, Screen, Section, Text, TextField } from "@/components/ui";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { useToast } from "@/providers/ToastProvider";
import { describeError } from "@/utils/errors-ui";
import { isEmail, isOtp } from "@/utils/validation";

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function EditForm({
  initial,
  phone,
  avatarUrl,
  initialEmail,
  emailVerified,
}: {
  initial: string | null | undefined;
  phone: string;
  avatarUrl: string | null;
  initialEmail: string | null;
  emailVerified: boolean;
}) {
  const { t } = useI18n();
  const theme = useTheme();
  const { colors } = theme;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;
  const toast = useToast();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initial ?? "");
  const [email, setEmail] = useState(initialEmail ?? "");
  const [otp, setOtp] = useState("");
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMessage, setPhotoMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const updateName = useApiMutation((displayName: string) => api.profile.update(displayName), {
    invalidate: [["profile"]],
    onSuccess: () => {
      setEditing(false);
      toast.show(t("common.saved"), "success");
    },
  });

  const requestEmailOtp = useApiMutation((requestedEmail: string) => api.profile.emailRequest(requestedEmail), {
    onSuccess: (_, requestedEmail) => {
      setPendingEmail(requestedEmail);
      setOtp("");
      setOtpModalOpen(true);
      toast.show(t("email.codeSent"), "success");
    },
  });

  const verifyEmailOtp = useApiMutation(
    ({ address, code }: { address: string; code: string }) => api.profile.emailVerify(address, code),
    {
      invalidate: [["profile"]],
      onSuccess: (result) => {
        setEmail(result.email);
        setPendingEmail(null);
        setOtp("");
        setOtpModalOpen(false);
        toast.show(t("email.verified"), "success");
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
        setPhotoPreview(result.avatarUrl);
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
        quality: 0.85,
        allowsMultipleSelection: false,
      });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      const type = asset.mimeType ?? "image/jpeg";
      if (!PHOTO_TYPES.includes(type)) {
        setPhotoMessage({ tone: "danger", text: t("profile.photoType") });
        return;
      }
      if (asset.fileSize && asset.fileSize > MAX_PHOTO_BYTES) {
        setPhotoMessage({ tone: "danger", text: t("profile.photoSize") });
        return;
      }
      setPhotoPreview(asset.uri);
      uploadPhoto.mutate({ uri: asset.uri, name: asset.fileName ?? "profile-photo.jpg", type });
    } catch (error) {
      setPhotoMessage({ tone: "danger", text: describeError(error, t) });
    }
  };

  const cancelEdit = () => {
    setName(initial ?? "");
    setPhotoPreview(null);
    setPhotoMessage(null);
    setEditing(false);
  };

  const normalizedEmail = email.trim().toLowerCase();
  const savedEmail = emailVerified ? initialEmail?.trim().toLowerCase() ?? "" : "";
  const isSavedEmail = normalizedEmail !== "" && normalizedEmail === savedEmail;
  const hasNameChanged = name.trim().length >= 2 && name.trim() !== (initial ?? "").trim();

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Card>
          <View style={{ gap: s.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: s.md }}>
              <ProfilePhoto uri={photoPreview ?? avatarUrl} label={t("profile.photo")} size={84} />
              <View style={{ flex: 1, gap: s.xxs ?? 2 }}>
                <Text variant="heading" numberOfLines={1}>
                  {name.trim() || initial || t("field.displayName")}
                </Text>
                <Text variant="small" color="muted">{phone}</Text>
                <Text variant="caption" color="muted">{t("profile.phoneReadOnly")}</Text>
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
            <Row icon="phone" title={phone} subtitle={t("profile.phoneReadOnly")} />
          </Card>
        </Section>

        <Section title={t("field.email")}>
          <Card>
            <View style={{ gap: s.sm }}>
              {savedEmail ? (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: s.sm }}>
                  <Text style={{ flex: 1 }}>{initialEmail}</Text>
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
            <Notice tone="info">{t("email.codeSent")}</Notice>
            {pendingEmail ? <Text variant="small" color="muted">{pendingEmail}</Text> : null}
            <TextField
              label={t("field.otp")}
              value={otp}
              onChangeText={(value) => setOtp(value.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
            />
            <Button
              title={t("auth.otp.verify")}
              loading={verifyEmailOtp.isPending}
              disabled={!isOtp(otp) || !pendingEmail}
              onPress={() => {
                if (pendingEmail) {
                  verifyEmailOtp.mutate({ address: pendingEmail, code: otp });
                }
              }}
            />
            <Button
              title={t("common.cancel")}
              variant="text"
              disabled={verifyEmailOtp.isPending}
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
  const { t } = useI18n();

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
      key={q.data.id}
      initial={q.data.displayName ?? ""}
      phone={q.data.phone}
      avatarUrl={q.data.avatarUrl ?? null}
      initialEmail={q.data.email}
      emailVerified={q.data.emailVerified}
    />
  );
}