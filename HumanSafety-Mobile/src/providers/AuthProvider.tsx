import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import * as Device from "expo-device";
import { api, client } from "@/api/instance";
import type { AuthUser, DeviceInput, Membership } from "@/api/contracts";
import { isApiError } from "@/api/errors";
import { env } from "@/config/env";
import { getInstallationId, prefs } from "@/storage/secure";
import { queryClient } from "./QueryProvider";
import { clearOfflineData } from "@/safety/offline-card";

export type Intent = "user" | "organization";
export type Workspace = { kind: "user" } | { kind: "org"; orgId: string };
type Status = "loading" | "signedOut" | "signedIn";

interface AuthValue {
  status: Status;
  user: AuthUser | null;
  memberships: Membership[];
  /** null while the person still has to choose (several organizations, organization intent). */
  workspace: Workspace | null;
  activeMembership: Membership | null;
  intent: Intent;
  setIntent: (i: Intent) => void;
  signIn: (phone: string, password: string) => Promise<void>;
  register: (b: { phone: string; displayName: string; password: string; proof: string }) => Promise<void>;
  signOut: () => Promise<void>;
  chooseWorkspace: (w: Workspace) => void;
  reloadMemberships: () => Promise<Membership[]>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Pure so it can be tested. Authorization is still enforced by the server on every call. */
export function resolveWorkspace(memberships: Membership[], intent: Intent, hint: string | null): Workspace | null {
  if (intent !== "organization") return { kind: "user" };
  if (memberships.length === 0) return { kind: "user" };
  const hinted = memberships.find((m) => m.organizationId === hint);
  if (hinted) return { kind: "org", orgId: hinted.organizationId };
  if (memberships.length === 1 && memberships[0]) return { kind: "org", orgId: memberships[0].organizationId };
  return null;
}

async function deviceInput(): Promise<DeviceInput> {
  return {
    installationId: await getInstallationId(),
    platform: Platform.OS === "ios" ? "ios" : "android",
    label: (Device.modelName ?? "Mobile device").slice(0, 80),
    appVersion: env.appVersion.slice(0, 30),
    osVersion: String(Device.osVersion ?? "").slice(0, 30) || undefined,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [workspace, setWorkspace] = useState<Workspace | null>({ kind: "user" });
  const [intent, setIntentState] = useState<Intent>("user");
  const intentRef = useRef<Intent>("user");

  const setIntent = useCallback((i: Intent) => {
    intentRef.current = i;
    setIntentState(i);
    prefs.set("intent", i).catch(() => undefined);
  }, []);

  const loadMemberships = useCallback(async (): Promise<Membership[]> => {
    try {
      const { items } = await api.auth.memberships();
      setMemberships(items);
      const hint = await prefs.get("workspace-org").catch(() => null);
      setWorkspace(resolveWorkspace(items, intentRef.current, hint));
      return items;
    } catch {
      setMemberships([]);
      setWorkspace({ kind: "user" });
      return [];
    }
  }, []);

  const clearLocal = useCallback(() => {
    queryClient.clear(); // personal data must not survive logout or account switch
    void clearOfflineData(); // local emergency card and last-known position are deleted too
    setUser(null);
    setMemberships([]);
    setWorkspace({ kind: "user" });
    setStatus("signedOut");
  }, []);

  useEffect(() => {
    client.onSessionEnded(clearLocal);
    (async () => {
      try {
        const [saved, restored] = await Promise.all([
          prefs.get("intent").catch(() => null),
          client.restore(),
        ]);
        if (saved === "organization" || saved === "user") {
          intentRef.current = saved;
          setIntentState(saved);
        }
        if (!restored) {
          setStatus("signedOut");
          return;
        }
        const [session] = await Promise.all([api.auth.session(), loadMemberships()]);
        setUser({ id: session.id, displayName: session.displayName, phone: session.phone });
        setStatus("signedIn");
      } catch (e) {
        // A network failure at launch must not destroy a valid session; only authoritative failures end it (client handles that).
        if (
          isApiError(e) &&
          (e.kind === "network" || e.kind === "timeout" || e.kind === "server" || e.kind === "unavailable") &&
          client.hasSession
        ) {
          setStatus("signedIn");
        } else {
          setStatus("signedOut");
        }
      }
    })();
  }, [clearLocal, loadMemberships]);

  const adopt = useCallback(
    async (result: { user: AuthUser } & Parameters<typeof client.setTokens>[0]) => {
      queryClient.clear();
      await client.setTokens(result);
      setUser(result.user);
      await loadMemberships();
      setStatus("signedIn");
    },
    [loadMemberships]
  );

  const signIn = useCallback(
    async (phone: string, password: string) => {
      await adopt(await api.auth.login({ phone, password, device: await deviceInput() }));
    },
    [adopt]
  );

  const register = useCallback(
    async (b: { phone: string; displayName: string; password: string; proof: string }) => {
      await adopt(await api.auth.register({ ...b, device: await deviceInput() }));
    },
    [adopt]
  );

  const signOut = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      /* server unreachable: local credentials are still removed */
    }
    await client.clearTokens();
    clearLocal();
  }, [clearLocal]);

  const chooseWorkspace = useCallback((w: Workspace) => {
    queryClient.clear();
    setWorkspace(w);
    if (w.kind === "org") prefs.set("workspace-org", w.orgId).catch(() => undefined);
  }, []);

  const activeMembership = useMemo(
    () => (workspace?.kind === "org" ? memberships.find((m) => m.organizationId === workspace.orgId) ?? null : null),
    [workspace, memberships]
  );

  const value = useMemo<AuthValue>(
    () => ({
      status,
      user,
      memberships,
      workspace,
      activeMembership,
      intent,
      setIntent,
      signIn,
      register,
      signOut,
      chooseWorkspace,
      reloadMemberships: loadMemberships,
    }),
    [status, user, memberships, workspace, activeMembership, intent, setIntent, signIn, register, signOut, chooseWorkspace, loadMemberships]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}