import { describe, expect, it } from "vitest";
import { AdminError, buildFilter, csvCell, escapeRegex, maskEmail, maskPhone, parsePaging } from "@/server/admin/engine";
import { getResource } from "@/server/admin/resources";

describe("admin engine helpers", () => {
  it("escapes regex metacharacters so search input cannot become a pattern", () => {
    expect(escapeRegex("a.*(b)|c[")).toBe("a\\.\\*\\(b\\)\\|c\\[");
    expect(new RegExp(escapeRegex(".*")).test("anything")).toBe(false);
  });

  it("masks phone numbers and emails", () => {
    expect(maskPhone("+919876543210")).toMatch(/3210$/);
    expect(maskPhone("+919876543210")).not.toContain("9876");
    expect(maskPhone("123")).toBe("••••");
    expect(maskEmail("alice@example.com")).toBe("a•••@example.com");
  });

  it("neutralises spreadsheet formula injection in CSV cells", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+1")).toBe("\"'+1\"");
    expect(csvCell("@cmd")).toBe("\"'@cmd\"");
    expect(csvCell("plain, text")).toBe("\"plain, text\"");
    expect(csvCell(null)).toBe("\"\"");
  });

  it("clamps pagination", () => {
    expect(parsePaging(new URLSearchParams("page=9999&pageSize=100000"))).toEqual({ page: 200, pageSize: 25 });
    expect(parsePaging(new URLSearchParams("page=-3&pageSize=50"))).toEqual({ page: 1, pageSize: 50 });
    expect(parsePaging(new URLSearchParams(""))).toEqual({ page: 1, pageSize: 25 });
  });
});

describe("list filters", () => {
  const users = getResource("users");

  it("builds an allowlisted filter and ignores unknown parameters", () => {
    const filter = buildFilter(users, new URLSearchParams("status=active&evil[$ne]=1&passwordHash=x"));
    expect(JSON.stringify(filter)).toContain("\"status\":\"active\"");
    expect(JSON.stringify(filter)).not.toContain("passwordHash");
  });

  it("expands named presets and supports virtual boolean filters from the registry", () => {
    const open = buildFilter(getResource("support-tickets"), new URLSearchParams("status=open&unassigned=true"));
    expect(JSON.stringify(open)).toContain('"status":{"$in":["open","assigned"]}');
    expect(JSON.stringify(open)).toContain('"assigneeId":null');
    expect(JSON.stringify(buildFilter(getResource("incidents"), new URLSearchParams("status=open")))).toContain("under-review");
  });

  it("rejects values outside the enum or malformed ids with a 422", () => {
    expect(() => buildFilter(users, new URLSearchParams("status=hacker"))).toThrow(AdminError);
    expect(() => buildFilter(getResource("emergencies"), new URLSearchParams("ownerId=not-an-id"))).toThrow(AdminError);
    expect(() => buildFilter(users, new URLSearchParams("from=not-a-date"))).toThrow(AdminError);
  });

  it("applies role-specific Admin queue presets without widening arbitrary filters", () => {
    const orgRequests = buildFilter(getResource("organization-requests"), new URLSearchParams("state=open"));
    const incidents = buildFilter(getResource("incidents"), new URLSearchParams("status=open"));
    const support = buildFilter(getResource("support-tickets"), new URLSearchParams("status=open&unassigned=true"));
    expect(JSON.stringify(orgRequests)).toContain('"state":{"$in":["submitted","queued","delivered","acknowledged","accepted","in-progress"]}');
    expect(JSON.stringify(incidents)).toContain('"status":{"$in":["submitted","triage","under-review","more-information","appealed"]}');
    expect(JSON.stringify(support)).toContain('"status":{"$in":["open","assigned"]}');
    expect(JSON.stringify(support)).toContain('"assigneeId":null');
    expect(() => buildFilter(getResource("organization-requests"), new URLSearchParams("state=unknown"))).toThrow(AdminError);
  });

  it("always applies the resource base filter (security events cannot leak other audit rows)", () => {
    const filter = buildFilter(getResource("security-events"), new URLSearchParams(""));
    expect(JSON.stringify(filter)).toContain("auth|security|admin|staff");
  });

  it("search never produces an unescaped regex", () => {
    const filter = buildFilter(users, new URLSearchParams("search=.*"));
    expect(JSON.stringify(filter)).toContain("\\\\.\\\\*");
  });
});
