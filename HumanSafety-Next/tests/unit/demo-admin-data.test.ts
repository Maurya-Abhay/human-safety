import { describe, expect, it } from "vitest";
import { createDemoAdminData } from "@/server/db/demo-admin-data";

describe("admin demo fixtures", () => {
  const groups = createDemoAdminData("not-a-login-hash", new Date("2026-01-01T00:00:00.000Z"));
  const documents = new Map(groups.map((group) => [group.name, group.documents]));

  it("provides records for each admin resource, with linked synthetic users and organizations", () => {
    expect(groups.map((group) => group.name)).toHaveLength(31);
    expect(documents.get("Users")).toHaveLength(2);
    expect(documents.get("Organization requests")?.[0].organizationId).toEqual(documents.get("Organizations")?.[0]._id);
    expect(documents.get("Support messages")?.[0].ticketId).toEqual(documents.get("Support tickets")?.[0]._id);
  });

  it("keeps the demo records inert and prevents them from claiming real service or provider activity", () => {
    expect(documents.get("Organizations")?.[0].status).toBe("pending");
    expect(documents.get("Notification queue")?.[0].state).toBe("cancelled");
    expect(documents.get("VIP plans")?.[0].active).toBe(false);
    expect(documents.get("Payments")?.[0].status).toBe("failed");
    expect(documents.get("Staff accounts")?.[0].status).toBe("suspended");
  });
});
