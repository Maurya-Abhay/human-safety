import React from "react";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { useStackOptions } from "@/components/navigation";
import { useI18n } from "@/localization/I18nProvider";

export default function AuthLayout() {
  const { status } = useAuth();
  const { t } = useI18n();
  const options = useStackOptions();

  if (status === "signedIn") return <Redirect href="/" />;

  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="user-login" options={{ title: t("auth.userLogin.title") }} />
      <Stack.Screen name="organization-login" options={{ title: t("auth.orgLogin.title") }} />
      <Stack.Screen name="user-register" options={{ title: t("auth.register.title") }} />
      <Stack.Screen name="verify-otp" options={{ title: t("auth.otp.title") }} />
      <Stack.Screen name="set-password" options={{ title: t("auth.setPassword.title") }} />
      <Stack.Screen name="forgot-password" options={{ title: t("auth.forgot.title") }} />
      <Stack.Screen name="reset-password" options={{ title: t("auth.reset.title") }} />
    </Stack>
  );
}