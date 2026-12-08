import React from "react";
import { screen } from "@testing-library/react-native";
import { renderScreen, mockAuthState } from "./harness";

const mockScreens: Record<string, { href?: null }> = {};
jest.mock("expo-router", () => {
  function Tabs({ children }: { children: React.ReactNode }) { return <>{children}</>; }
  Tabs.Screen = function TabsScreen({ name, options }: { name: string; options: { href?: null } }) { mockScreens[name] = options; return null; };
  return { Tabs, router: { replace: jest.fn() }, Redirect: () => null, Stack: () => null };
});
jest.mock("@/providers/AuthProvider", () => ({ useAuth: () => require("./harness").mockAuthState }));
jest.mock("@/api/instance", () => ({ api: { notifications: { unread: jest.fn(async () => ({ unread: 0 })) } }, client: {}, configError: null }));
import OrgTabs from "@/app/(organization)/(tabs)/_layout";

const membership = (role: "admin" | "operator", verified = true) => ({ organizationId: "o1", name: "City Hospital", orgType: "hospital", role, verified, availability: "available" });
const set = (m: ReturnType<typeof membership>) => { mockAuthState.workspace = { kind: "org", orgId: "o1" } as never; mockAuthState.activeMembership = m; mockAuthState.memberships = [m]; };
beforeEach(() => { for (const k of Object.keys(mockScreens)) delete mockScreens[k]; });

describe("organization navigation", () => {
  test("operators get Overview/Requests/Services/Account and NO Team tab", async () => {
    set(membership("operator"));
    await renderScreen(<OrgTabs />);
    expect(Object.keys(mockScreens).sort()).toEqual(["account", "overview", "requests", "services", "team"]);
    expect(mockScreens.team?.href).toBeNull();
    expect(mockScreens.overview?.href).toBeUndefined();
  });
  test("admins see the Team tab", async () => {
    set(membership("admin"));
    await renderScreen(<OrgTabs />);
    expect(mockScreens.team?.href).toBeUndefined();
  });
  test("an unverified organization shows the blocked state instead of operational tabs", async () => {
    set(membership("admin", false));
    await renderScreen(<OrgTabs />);
    await screen.findByText("Organization access unavailable");
    expect(Object.keys(mockScreens)).toEqual([]);
  });
});
