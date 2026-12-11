import React, { useEffect, useState } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { QueryClient, QueryClientProvider, focusManager, onlineManager } from "@tanstack/react-query";
import { isApiError } from "@/api/errors";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000, // in-memory only: nothing is persisted to disk
        refetchOnWindowFocus: false,
        retry: (count, error) =>
          count < 2 &&
          isApiError(error) &&
          (error.kind === "network" || error.kind === "timeout" || error.kind === "server"),
      },
      mutations: { retry: false }, // never auto-retry writes (SOS, requests, payments)
    },
  });
}

export const queryClient = createQueryClient();

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => queryClient);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => {
      onlineManager.setOnline(s.isConnected !== false);
    });
    return () => unsub();
  }, []);

  // React Native has no window focus: without this, every refetchInterval keeps polling while the app is in the
  // background (battery, mobile data and server load). Polling now pauses in the background and resumes in the foreground.
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (status: AppStateStatus) => focusManager.setFocused(status === "active"));
    return () => sub.remove();
  }, []);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}