import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { I18nProvider } from "@/localization/I18nProvider";
import { ToastProvider } from "@/providers/ToastProvider";

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function TestQueryProvider({ client, children }: { client: QueryClient; children: React.ReactNode }) {
  React.useEffect(() => () => client.clear(), [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function renderScreen(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider><I18nProvider><TestQueryProvider client={client}><ToastProvider>{ui}</ToastProvider></TestQueryProvider></I18nProvider></ThemeProvider>
    </SafeAreaProvider>,
  );
}

export const mockAuthState = {
  status: "signedIn", user: { id: "u1", displayName: "Asha", phone: "+919876543210" }, memberships: [] as unknown[], workspace: { kind: "user" },
  activeMembership: null as unknown, intent: "user", setIntent: jest.fn(), signIn: jest.fn(), register: jest.fn(), signOut: jest.fn(), chooseWorkspace: jest.fn(), reloadMemberships: jest.fn(async (): Promise<unknown[]> => []),
};
