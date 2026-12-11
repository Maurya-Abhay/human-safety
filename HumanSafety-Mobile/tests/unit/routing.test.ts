import { routeForNotification } from "@/notifications/routing";
import { resolveWorkspace } from "@/providers/AuthProvider";
import type { Membership } from "@/api/contracts";

describe("notification deep links (types/data as produced by the backend)", () => {
  test("org case notification opens the case only in the org workspace", () => {
    expect(routeForNotification("case.new", { requestId: "c1", organizationId: "o1" }, "org")).toEqual({ pathname: "/(organization)/requests/[caseId]", params: { caseId: "c1", organizationId: "o1" } });
    // A user-workspace session must never be routed into an organization screen.
    expect(routeForNotification("case.new", { requestId: "c1", organizationId: "o1" }, "user")?.pathname).toBe("/(user)/notifications");
  });
  test("user request updates, invitations and shares", () => {
    expect(routeForNotification("case.update", { requestId: "r1" }, "user")).toEqual({ pathname: "/(user)/service-requests/[id]", params: { id: "r1" } });
    expect(routeForNotification("family.invitation", {}, "user")?.pathname).toBe("/(user)/family/invitations");
    expect(routeForNotification("contact.invitation", {}, "user")?.pathname).toBe("/(user)/trusted-contacts/incoming");
    expect(routeForNotification("location.share_started", { shareId: "s1" }, "user")).toEqual({ pathname: "/(user)/location/view/[id]", params: { id: "s1" } });
  });
  test("emergency alerts to contacts open the alert screen (the server still checks the recipient)", () => {
    expect(routeForNotification("emergency.alert", { emergencyId: "e1", ownerId: "u2" }, "user")).toEqual({ pathname: "/(user)/safety/alert/[id]", params: { id: "e1" } });
    expect(routeForNotification("emergency.org_shared", { emergencyId: "e1" }, "user")?.pathname).toBe("/(user)/sos/[id]");
  });
  test("hardware confirmation notifications preserve the deadline and auto-confirm consent", () => {
    expect(routeForNotification("safety.confirm", { eventId: "event-1", kind: "hardware", deadline: "12345", auto: "1" }, "user")).toEqual({
      pathname: "/(user)/safety/confirm",
      params: { eventId: "event-1", kind: "hardware", deadline: "12345", auto: "1" },
    });
  });
  test("Protection Mode notification opens the activity screen", () => {
    expect(routeForNotification("protection.activity", {}, "user")).toEqual({ pathname: "/(user)/(tabs)/home" });
  });
  test("missing or malformed data never crashes, it falls back to the inbox", () => {
    expect(routeForNotification("case.update", undefined, "user")?.pathname).toBe("/(user)/notifications");
    expect(routeForNotification("case.update", { requestId: 42 }, "user")?.pathname).toBe("/(user)/notifications");
    expect(routeForNotification("totally.unknown", {}, "org")?.pathname).toBe("/(organization)/notifications");
  });
});

describe("workspace resolution", () => {
  const m = (id: string, verified = true): Membership => ({ organizationId: id, name: id, orgType: "hospital", role: "operator", verified, availability: "available" });
  test("individual intent is always the personal workspace", () => expect(resolveWorkspace([m("a")], "user", null)).toEqual({ kind: "user" }));
  test("organization intent without a membership stays in the personal workspace until approval", () => expect(resolveWorkspace([], "organization", null)).toEqual({ kind: "user" }));
  test("single membership opens directly; several need a choice unless a still-valid hint exists", () => {
    expect(resolveWorkspace([m("a")], "organization", null)).toEqual({ kind: "org", orgId: "a" });
    expect(resolveWorkspace([m("a"), m("b")], "organization", null)).toBeNull();
    expect(resolveWorkspace([m("a"), m("b")], "organization", "b")).toEqual({ kind: "org", orgId: "b" });
    expect(resolveWorkspace([m("a"), m("b")], "organization", "stale-removed-org")).toBeNull();
  });
});
