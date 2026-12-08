import React, { useEffect, useState } from "react";
import NetInfo from "@react-native-community/netinfo";
import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { isApiError } from "@/api/errors";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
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

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}