import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Badge, Button, Card, Chip, ChipRow, EmptyState, Loading, Notice, Screen, Section, SwitchRow, Text, TextField } from "@/components/ui";
import { api } from "@/api/instance";
import type { OrganizationApplicationDto, OrganizationApplicationState } from "@/api/contracts";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useAuth } from "@/providers/AuthProvider";
import { useI18n } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing } from "@/theme/tokens";
import { describeError } from "@/utils/errors-ui";
import { isApiError } from "@/api/errors";
import { isEmail } from "@/utils/validation";

const CATEGORIES = ["hospital-clinic", "ambulance", "police-help-desk", "petrol-support", "other"] as const;

function stateTone(state: OrganizationApplicationState) {
  if (state === "approved") return "success";
  if (state === "rejected" || state === "suspended") return "danger";
  if (state === "changes-requested") return "warning";
  return "info";
}

function applicationError(reason: unknown, t: ReturnType<typeof useI18n>["t"]) {
  if (isApiError(reason) && reason.code === "APPLICATION_ALREADY_APPROVED") {
    return t("orgApplications.alreadyApproved");
  }
  const message =
    isApiError(reason) && reason.details.length
      ? reason.details.map(({ path, message }) => (path ? `${path}: ${message}` : message)).join("\n")
      : describeError(reason, t);
  return isApiError(reason) && reason.requestId
    ? `${message}\n${t("orgApplications.errorReference", { id: reason.requestId })}`
    : message;
}

export default function OrganizationApplications() {
  const { t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const { user, chooseWorkspace, setIntent, reloadMemberships } = useAuth();

  const profile = useApiQuery(["profile"], () => api.profile.get());
  const applications = useApiQuery(["org-applications"], () => api.orgApplications.list(), {
    refetchInterval: 30_000,
  });

  const [organizationName, setOrganizationName] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("hospital-clinic");
  const [contactEmail, setContactEmail] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [services, setServices] = useState("");
  const [declaration, setDeclaration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [recentlySubmitted, setRecentlySubmitted] = useState<OrganizationApplicationDto | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  const create = useApiMutation(
    (body: {
      organizationName: string;
      category: string;
      contactEmail: string;
      address: string;
      services: string[];
      declaration: true;
    }) => api.orgApplications.create(body),
    { invalidate: [["org-applications"]], silent: true }
  );

  const linkApplication = useApiMutation(
    (applicationId: string) => api.orgApplications.link(applicationId),
    { silent: true }
  );

  const email = contactEmail ?? profile.data?.email ?? "";
  const activeCount = applications.data?.activeCount ?? 0;
  const limitReached = applications.data !== undefined && activeCount >= 1;
  const historyItems = applications.data?.items ?? [];
  const hasApprovedApplication = historyItems.some((item) => item.state === "approved");
  const visibleApplications =
    recentlySubmitted && !historyItems.some((item) => item.id === recentlySubmitted.id)
      ? [recentlySubmitted, ...historyItems]
      : historyItems;
  const approvedOrganization = applications.data?.items.find(
    (item) => item.state === "approved" && item.organizationLinked && item.organizationId
  );

  useEffect(() => {
    const organizationId = approvedOrganization?.organizationId;
    if (!organizationId) return;
    let active = true;
    void reloadMemberships().then((memberships) => {
      if (
        !active ||
        !memberships.some(
          (m) => m.organizationId === organizationId && m.role === "admin" && m.verified
        )
      ) {
        return;
      }
      setIntent("organization");
      chooseWorkspace({ kind: "org", orgId: organizationId });
      router.replace("/");
    });
    return () => {
      active = false;
    };
  }, [approvedOrganization?.organizationId, chooseWorkspace, reloadMemberships, setIntent]);

  function clearFeedback() {
    setError(null);
    setSubmitted(false);
  }

  async function submit() {
    clearFeedback();
    const name = organizationName.trim();
    const normalizedEmail = email.trim();
    const normalizedAddress = address.trim();
    const submittedServices = services
      .split(",")
      .map((service) => service.trim())
      .filter(Boolean);

    if (name.length < 2) return setError(t("orgApplications.errorName"));
    if (!isEmail(normalizedEmail) || normalizedEmail.length > 200) {
      return setError(t("orgApplications.errorEmail"));
    }
    if (normalizedAddress.length < 5) return setError(t("orgApplications.errorAddress"));
    if (
      submittedServices.length > 20 ||
      submittedServices.some((service) => service.length < 2 || service.length > 100)
    ) {
      return setError(t("orgApplications.errorServices"));
    }
    if (!declaration) return setError(t("orgApplications.errorDeclaration"));

    try {
      const created = await create.mutateAsync({
        organizationName: name,
        category,
        contactEmail: normalizedEmail,
        address: normalizedAddress,
        services: submittedServices,
        declaration: true,
      });
      setRecentlySubmitted({
        id: created.id,
        organizationName: created.organizationName,
        category,
        contactName: profile.data?.displayName ?? user?.displayName ?? "",
        state: created.state,
        reviewReason: null,
        contactEmail: normalizedEmail,
        contactPhone: profile.data?.phone ?? user?.phone ?? "",
        address: normalizedAddress,
        services: submittedServices,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
        organizationId: null,
        organizationLinked: false,
      });
      setOrganizationName("");
      setAddress("");
      setServices("");
      setDeclaration(false);
      setSubmitted(true);
      setIntent("organization");
    } catch (reason) {
      setError(applicationError(reason, t));
    }
  }

  function openOrganization(organizationId: string) {
    setIntent("organization");
    chooseWorkspace({ kind: "org", orgId: organizationId });
    router.replace("/");
  }

  async function connectOrganization(applicationId: string) {
    setLinkError(null);
    try {
      const { organizationId } = await linkApplication.mutateAsync(applicationId);
      const memberships = await reloadMemberships();
      if (
        !memberships.some(
          (m) => m.organizationId === organizationId && m.role === "admin" && m.verified
        )
      ) {
        setLinkError(t("orgApplications.linkNotConfirmed"));
        return;
      }
      setIntent("organization");
      chooseWorkspace({ kind: "org", orgId: organizationId });
      router.replace("/");
    } catch (reason) {
      setLinkError(applicationError(reason, t));
    }
  }

  return (
    <Screen>
      <View style={{ paddingTop: s.md, gap: s.xs }}>
        <Text variant="heading">{t("orgApplications.title")}</Text>
        <Text color="muted">{t("orgApplications.body")}</Text>
      </View>

      <Card>
        <View style={{ gap: s.xs }}>
          <Text variant="title">{profile.data?.displayName ?? user?.displayName}</Text>
          <Text color="muted">{profile.data?.phone ?? user?.phone}</Text>
        </View>
      </Card>

      <Section title={t("orgApplications.history")}>
        {applications.isPending && !applications.data ? (
          <Loading />
        ) : visibleApplications.length ? (
          <>
            {applications.isError ? (
              <Card>
                <View style={{ gap: s.sm }}>
                  <Notice tone="danger">{describeError(applications.error, t)}</Notice>
                  <Button
                    title={t("common.retry")}
                    variant="secondary"
                    onPress={() => applications.refetch()}
                  />
                </View>
              </Card>
            ) : null}

            {visibleApplications.map((application) => (
              <Card key={application.id}>
                <View style={{ gap: s.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: s.md,
                    }}
                  >
                    <Text variant="bodyStrong" style={{ flex: 1 }}>
                      {application.organizationName}
                    </Text>
                    <Badge
                      tone={stateTone(application.state)}
                      label={t(`orgApplications.status.${application.state}`)}
                    />
                  </View>

                  <Text variant="small" color="muted">
                    {t(`orgApplications.category.${application.category as (typeof CATEGORIES)[number]}`)}
                  </Text>

                  {application.reviewReason ? (
                    <Notice
                      tone={application.state === "changes-requested" ? "warning" : "neutral"}
                    >
                      {application.reviewReason}
                    </Notice>
                  ) : null}

                  <Button
                    title={t("orgApplications.viewDetails")}
                    variant="text"
                    onPress={() =>
                      router.push({
                        pathname: "/(user)/organization-applications/[id]",
                        params: { id: application.id },
                      })
                    }
                  />

                  {application.state === "approved" ? (
                    <>
                      <Notice tone={application.organizationLinked ? "success" : "warning"}>
                        {t(
                          application.organizationLinked
                            ? "orgApplications.approved"
                            : "orgApplications.approvedUnlinked"
                        )}
                      </Notice>
                      {application.organizationId && application.organizationLinked ? (
                        <Button
                          title={t("orgApplications.openWorkspace")}
                          variant="secondary"
                          onPress={() => openOrganization(application.organizationId!)}
                        />
                      ) : application.organizationId ? (
                        <Button
                          title={t("orgApplications.linkAndOpen")}
                          variant="secondary"
                          loading={linkApplication.isPending}
                          onPress={() => connectOrganization(application.id)}
                        />
                      ) : null}
                      {linkError ? <Notice tone="danger">{linkError}</Notice> : null}
                    </>
                  ) : null}
                </View>
              </Card>
            ))}
          </>
        ) : applications.isError ? (
          <Card>
            <View style={{ gap: s.sm }}>
              <Notice tone="danger">{describeError(applications.error, t)}</Notice>
              <Button
                title={t("common.retry")}
                variant="secondary"
                onPress={() => applications.refetch()}
              />
            </View>
          </Card>
        ) : (
          <Card>
            <EmptyState icon="building" title={t("orgApplications.empty")} />
          </Card>
        )}
      </Section>

      {!hasApprovedApplication ? (
        <Card>
          <View style={{ gap: s.md }}>
            <Text variant="title">
              {applications.data
                ? t("orgApplications.count", { n: activeCount })
                : applications.isPending
                  ? t("orgApplications.countChecking")
                  : t("orgApplications.countUnavailable")}
            </Text>

            {limitReached ? <Notice tone="warning">{t("orgApplications.limit")}</Notice> : null}

            <Text variant="small" color="muted">
              {t("orgApplications.requirements")}
            </Text>

            <TextField
              label={t("orgApplications.name")}
              value={organizationName}
              onChangeText={(value) => {
                setOrganizationName(value);
                clearFeedback();
              }}
              maxLength={200}
              autoCapitalize="words"
            />

            <View style={{ gap: s.sm }}>
              <Text variant="label">{t("orgApplications.category")}</Text>
              <ChipRow>
                {CATEGORIES.map((item) => (
                  <Chip
                    key={item}
                    label={t(`orgApplications.category.${item}`)}
                    selected={category === item}
                    onPress={() => {
                      setCategory(item);
                      clearFeedback();
                    }}
                  />
                ))}
              </ChipRow>
            </View>

            <TextField
              label={t("orgApplications.email")}
              value={email}
              onChangeText={(value) => {
                setContactEmail(value);
                clearFeedback();
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              maxLength={200}
            />

            <TextField
              label={t("orgApplications.address")}
              value={address}
              onChangeText={(value) => {
                setAddress(value);
                clearFeedback();
              }}
              multiline
              numberOfLines={3}
              maxLength={500}
            />

            <TextField
              label={t("orgApplications.services")}
              value={services}
              onChangeText={(value) => {
                setServices(value);
                clearFeedback();
              }}
              multiline
              numberOfLines={3}
              maxLength={1000}
            />

            <SwitchRow
              label={t("orgApplications.terms")}
              value={declaration}
              onValueChange={(value) => {
                setDeclaration(value);
                clearFeedback();
              }}
            />

            {submitted ? <Notice tone="success">{t("orgApplications.submitted")}</Notice> : null}
            {error ? <Notice tone="danger">{error}</Notice> : null}

            <Button
              title={t("orgApplications.submit")}
              onPress={submit}
              loading={create.isPending}
              disabled={limitReached || create.isPending}
            />
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}