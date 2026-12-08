import React, { useRef, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/instance";
import { Button, Card, Notice, Screen, SwitchRow, Text, TextField } from "@/components/ui";
import { useApiMutation } from "@/hooks/useApi";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { ensureForegroundPermission, currentPoint } from "@/permissions/useForegroundTracker";
import { newIdempotencyKey } from "@/utils/ids";
import { describeError } from "@/utils/errors-ui";
import { isApiError } from "@/api/errors";
import type { Coordinates, DataScope } from "@/api/contracts";

const SCOPES: DataScope[] = ["identity", "contact", "location", "medical-details"];

export default function NewRequest() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { organizationId = "", emergencyId } = useLocalSearchParams<{ organizationId?: string; emergencyId?: string }>();

  const [scope, setScope] = useState<DataScope[]>([]);
  const [note, setNote] = useState("");
  const [permError, setPermError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey("req"));

  const m = useApiMutation(
    async () => {
      let location: Coordinates | undefined;
      if (scope.includes("location")) {
        if ((await ensureForegroundPermission()) !== "granted") {
          throw Object.assign(new Error("perm"), { perm: true });
        }
        location = (await currentPoint()) ?? undefined;
        if (!location) throw Object.assign(new Error("loc"), { loc: true });
      }
      return api.organizations.createRequest(
        {
          organizationId,
          dataScope: scope,
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(emergencyId ? { emergencyId } : {}),
          ...(location ? { location } : {}),
        },
        key.current
      );
    },
    {
      invalidate: [["requests"], ["paged"]],
      silent: true,
      onSuccess: (r) => router.replace({ pathname: "/(user)/service-requests/[id]", params: { id: r.id } }),
    }
  );

  const toggle = (item: DataScope) =>
    setScope((cur) => (cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item]));

  const err = m.error
    ? (m.error as { perm?: boolean }).perm
      ? t("perm.location.denied")
      : (m.error as { loc?: boolean }).loc
        ? t("err.noLocation")
        : describeError(m.error, t)
    : permError;

  const unknown = isApiError(m.error) && m.error.outcomeUnknown;

  return (
    <Screen
      footer={
        <Button
          title={t("req.send")}
          icon="send"
          loading={m.isPending}
          disabled={!organizationId}
          onPress={() => {
            setPermError(null);
            m.mutate(undefined);
          }}
        />
      }
    >
      <View style={{ paddingTop: s.md, gap: s.md }}>
        <Notice tone="warning" title={t("req.notDispatch.title")}>{t("req.notDispatch.body")}</Notice>

        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="title">{t("req.share.title")}</Text>
            <Text variant="small" color="muted">{t("req.share.body")}</Text>
            {SCOPES.map((item) => (
              <SwitchRow
                key={item}
                label={t(`scope.${item}`)}
                hint={t(`scope.${item}.hint`)}
                value={scope.includes(item)}
                onValueChange={() => toggle(item)}
              />
            ))}
          </View>
        </Card>

        <TextField
          label={t("req.note")}
          value={note}
          onChangeText={setNote}
          multiline
          style={{ minHeight: 80, textAlignVertical: "top" }}
          maxLength={2000}
        />

        {unknown ? <Notice tone="warning">{t("req.unknown")}</Notice> : null}
        {err ? <Notice tone="danger">{err}</Notice> : null}
      </View>
    </Screen>
  );
}