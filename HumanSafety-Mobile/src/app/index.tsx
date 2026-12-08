import React from "react";
import { Redirect } from "expo-router";
import { Loading, Screen } from "@/components/ui";
import { useAuth } from "@/providers/AuthProvider";

export default function Index() {
  const { status, workspace } = useAuth();

  if (status === "loading") {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (status === "signedOut") return <Redirect href="/(auth)/welcome" />;
  if (!workspace) return <Redirect href="/workspace" />;

  return workspace.kind === "org" ? (
    <Redirect href="/(organization)/(tabs)/overview" />
  ) : (
    <Redirect href="/(user)/(tabs)/home" />
  );
}