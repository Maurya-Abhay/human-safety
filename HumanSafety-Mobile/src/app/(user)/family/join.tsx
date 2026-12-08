import React, { useState } from "react";
import { View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Button, Notice, Screen, TextField } from "@/components/ui";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useToast } from "@/providers/ToastProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";
import { extractInviteCode } from "@/features/shared/invite";

/** Join with a pasted code or a code from the deep link. Membership only: location sharing stays off. */
export default function JoinFamily() {
  const { t } = useI18n();
  const toast = useToast();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const r = theme.radius ?? tokenRadius;
  const params = useLocalSearchParams<{ code?: string }>();

  const [code, setCode] = useState(typeof params.code === "string" ? params.code : "");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  async function startScan() {
    setScanError(null);
    const result = permission?.granted ? permission : await requestPermission();
    if (!result.granted) return setScanError(t("famlink.cameraDenied"));
    setScanning(true);
  }

  function onScanned(value: string) {
    const found = extractInviteCode(value);
    if (!found) return setScanError(t("famlink.badQr"));
    setScanError(null);
    setCode(found);
    setScanning(false);
  }

  const valid = /^[A-Za-z0-9_-]{43}$/.test(code.trim());
  const join = useApiMutation(() => api.familyLinks.join(code.trim()), {
    invalidate: [["families"]],
    onSuccess: (res) => {
      toast.show(t("famlink.joined", { name: res.familyName }), "success");
      router.replace("/(user)/(tabs)/family");
    },
  });

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="info">{t("famlink.joinNote")}</Notice>
        {scanning ? (
          <View style={{ height: 320, borderRadius: r.sm, overflow: "hidden" }} accessible accessibilityLabel={t("famlink.scanning")}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={(res) => onScanned(res.data)} />
          </View>
        ) : null}
        {scanError ? <Notice tone="warning">{scanError}</Notice> : null}
        <Button title={scanning ? t("famlink.stopScan") : t("famlink.scan")} variant="secondary" icon="search" onPress={() => (scanning ? setScanning(false) : void startScan())} />
        <TextField label={t("famlink.code")} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} />
        <Button title={t("famlink.joinBtn")} icon="users" loading={join.isPending} disabled={!valid} onPress={() => join.mutate(undefined)} />
      </View>
    </Screen>
  );
}