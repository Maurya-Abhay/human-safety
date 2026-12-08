import { describe, expect, it } from "vitest";
import {
  permissionsFor,
  rolePermissions,
  roleTemplates,
} from "../../src/server/authorization/permissions";

describe("Admin role permissions", () => {
  it("includes exactly the four approved role templates", () => {
    expect(Object.keys(rolePermissions)).toEqual([
      "Administrator",
      "Support",
      "Organization Reviewer",
      "Moderator",
    ]);
    expect(roleTemplates).toHaveLength(4);
  });

  it("denies Administrator-only billing actions to Support", () => {
    expect(rolePermissions.Support).not.toContain("billing.write");
  });

  it("restricts Moderator to incident review", () => {
    expect(rolePermissions.Moderator).toEqual(["dashboard.read", "incidents.read", "incidents.moderate"]);
  });

  it("grants only organization review work to Organization Reviewer", () => {
    expect(rolePermissions["Organization Reviewer"]).toContain("organizations.review");
    expect(rolePermissions["Organization Reviewer"]).not.toContain("billing.read");
    expect(rolePermissions["Organization Reviewer"]).not.toContain("staff.read");
  });

  it("supports explicit, allowlisted permission additions", () => {
    const support = permissionsFor("Support", ["billing.read", "not-a-permission"]);
    expect(support.has("billing.read")).toBe(true);
    expect(support.has("settings.write")).toBe(false);
    expect([...support]).not.toContain("not-a-permission");
  });
});
