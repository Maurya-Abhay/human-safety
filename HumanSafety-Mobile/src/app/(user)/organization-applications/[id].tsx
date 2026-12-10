import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Badge, Button, Card, EmptyState, ErrorState, Loading, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { api } from "@/api/instance";
import type { OrganizationApplicationState } from "@/api/contracts";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { formatDateTime } from "@/utils/format";

const CATEGORIES = ["hospital-clinic", "ambulance", "police-help-desk", "petrol-support", "other"] as const;
const STEPS = ["received", "review", "decision"] as const;

function stateTone(state: OrganizationApplicationState) {
  if (state === "approved") return "success";
  if (state === "rejected" || state === "suspended") return "danger";
  if (state === "changes-requested") return "warning";
  return "info";
}

export default function OrganizationApplicationDetail() {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const { chooseWorkspace, setIntent, reloadMemberships } = useAuth();

  const applications = useApiQuery(["org-applications"], () => api.orgApplications.list(), { refetchInterval: 30_000 });
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkApplication = useApiMutation((applicationId: string) => api.orgApplications.link(applicationId), { silent: true });

  if (applications.isPending && !applications.data) return <Screen><Loading /></Screen>;
  if (applications.isError && !applications.data) {
    return (
      <Screen>
        <ErrorState message={describeError(applications.error, t)} onRetry={() => applications.refetch()} />
      </Screen>
    );
  }

  const application = applications.data?.items.find((item) => item.id === id);
  if (!application) {
    return (
      <Screen>
        <EmptyState icon="building" title={t("orgApplications.notFound")} />
      </Screen>
    );
  }

  const category = CATEGORIES.find((item) => item === application.category) ?? "other";
  const finalState = application.state === "approved" || application.state === "rejected" || application.state === "suspended";
  const currentStep =
    application.state === "pending"
      ? 0
      : application.state === "under-review" || application.state === "changes-requested"
        ? 1
        : 2;

  function openOrganization() {
    if (!application?.organizationId || !application.organizationLinked) return;
    setIntent("organization");
    chooseWorkspace({ kind: "org", orgId: application.organizationId });
    router.replace("/");
  }

  async function connectOrganization() {
    if (!application?.organizationId) return;
    setLinkError(null);
    try {
      const { organizationId } = await linkApplication.mutateAsync(application.id);
      const memberships = await reloadMemberships();
      if (!memberships.some((m) => m.organizationId === organizationId && m.role === "admin" && m.verified)) {
        setLinkError(t("orgApplications.linkNotConfirmed"));
        return;
      }
      setIntent("organization");
      chooseWorkspace({ kind: "org", orgId: organizationId });
      router.replace("/");
    } catch (reason) {
      setLinkError(describeError(reason, t));
    }
  }

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.md }}>
        {applications.isError ? <Notice tone="warning">{describeError(applications.error, t)}</Notice> : null}

        <Card>
          <View style={{ gap: s.xs }}>
            <Text variant="heading">{application.organizationName}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Badge tone={stateTone(application.state)} label={t(`orgApplications.status.${application.state}`)} />
            </View>
            <Text variant="small" color="muted">{t("orgApplications.reference", { id: application.id })}</Text>
            <Text variant="small" color="muted">{t("orgApplications.submittedAt", { date: formatDateTime(application.createdAt, locale) })}</Text>
            <Text variant="small" color="muted">{t("orgApplications.updatedAt", { date: formatDateTime(application.updatedAt, locale) })}</Text>

            {application.state === "approved" ? (
              <View style={{ gap: s.sm, marginTop: s.xs }}>
                <Notice tone={application.organizationLinked ? "success" : "warning"}>
                  {t(application.organizationLinked ? "orgApplications.approved" : "orgApplications.approvedUnlinked")}
                </Notice>
                {application.organizationId && application.organizationLinked ? (
                  <Button title={t("orgApplications.openWorkspace")} variant="secondary" onPress={openOrganization} />
                ) : application.organizationId ? (
                  <Button
                    title={t("orgApplications.linkAndOpen")}
                    variant="secondary"
                    loading={linkApplication.isPending}
                    onPress={connectOrganization}
                  />
                ) : null}
                {linkError ? <Notice tone="danger">{linkError}</Notice> : null}
              </View>
            ) : null}
          </View>
        </Card>

        <Section title={t("orgApplications.progress")}>
          <Card>
            {STEPS.map((step, index) => {
              const complete = index < currentStep || (finalState && index === currentStep);
              const current = !finalState && index === currentStep;
              const tone = complete ? "success" : current ? "info" : "neutral";
              const label = complete
                ? t("orgApplications.progress.complete")
                : current
                  ? t("orgApplications.progress.current")
                  : t("orgApplications.progress.upcoming");
              return <Row key={step} title={t(`orgApplications.progress.${step}`)} badge={<Badge tone={tone} label={label} />} />;
            })}
          </Card>
        </Section>

        {application.reviewReason ? (
          <Notice
            tone={application.state === "changes-requested" ? "warning" : "neutral"}
            title={t("orgApplications.reviewNote")}
          >
            {application.reviewReason}
          </Notice>
        ) : application.state === "pending" || application.state === "under-review" ? (
          <Notice tone="info">{t("orgApplications.reviewWaiting")}</Notice>
        ) : application.state === "changes-requested" ? (
          <Notice tone="warning">{t("orgApplications.changesNoReason")}</Notice>
        ) : null}

        <Section title={t("orgApplications.submittedDetails")}>
          <Card>
            <View style={{ gap: s.xs }}>
              <Text variant="label">{t("orgApplications.category")}</Text>
              <Text>{t(`orgApplications.category.${category}`)}</Text>
              <Text variant="label">{t("orgApplications.address")}</Text>
              <Text>{application.address}</Text>
              <Text variant="label">{t("orgApplications.services")}</Text>
              <Text>{application.services.length ? application.services.join(", ") : t("orgApplications.noServices")}</Text>
            </View>
          </Card>
        </Section>

        <Section title={t("orgApplications.contactDetails")}>
          <Card>
            <Row title={t("orgApplications.contactName")} subtitle={application.contactName} />
            <Row title={t("orgApplications.email")} subtitle={application.contactEmail} />
            <Row title={t("field.phone")} subtitle={application.contactPhone} />
          </Card>
        </Section>
      </View>
    </Screen>
  );
}