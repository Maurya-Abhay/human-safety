import React, { useState } from "react";
import { Share, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SvgXml } from "react-native-svg";
import { api } from "@/api/instance";
import type { FamilyInviteLinkCreated } from "@/api/contracts";
import { Button, Card, Notice, Screen, Text } from "@/components/ui";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useToast } from "@/providers/ToastProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { formatDateTime } from "@/utils/format";

/** Single-use QR/link invitation. The QR code is drawn on a white tile so scanners can read it in dark mode. */
export default function InviteLink() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const r = theme.radius ?? tokenRadius;
  const { familyId = "" } = useLocalSearchParams<{ familyId: string }>();

  const [link, setLink] = useState<FamilyInviteLinkCreated | null>(null);
  const create = useApiMutation(() => api.familyLinks.create(familyId), { onSuccess: (res) => setLink(res) });
  const revoke = useApiMutation(() => api.familyLinks.revoke(familyId, link!.id), {
    onSuccess: () => {
      setLink(null);
      toast.show(t("famlink.revoked"), "success");
    },
  });

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="warning">{t("famlink.note")}</Notice>
        {!link ? (
          <Button title={t("famlink.create")} icon="plus" loading={create.isPending} onPress={() => create.mutate(undefined)} />
        ) : (
          <Card>
            <View style={{ gap: s.md }}>
              <View
                style={{ alignItems: "center", backgroundColor: "#FFFFFF", padding: s.md, borderRadius: r.sm }}
                accessible
                accessibilityLabel={t("famlink.title")}
              >
                <SvgXml xml={link.qrSvg} width={220} height={220} />
              </View>
              <Text variant="caption" color="muted">{t("famlink.expires", { when: formatDateTime(link.expiresAt, locale) })}</Text>
              <Button title={t("famlink.share")} icon="share" onPress={() => void Share.share({ message: link.url })} />
              <Button title={t("famlink.revoke")} variant="destructive" loading={revoke.isPending} onPress={() => revoke.mutate(undefined)} />
            </View>
          </Card>
        )}
      </View>
    </Screen>
  );
}