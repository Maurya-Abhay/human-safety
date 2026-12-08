import { describe, expect, it } from "vitest";
import { CASE_ACTIONS, OPEN_STATES, TERMINAL_STATES } from "@/server/mobile/cases";
import { distanceKm, orgTypeFromCategory } from "@/server/mobile/org";
import { OrganizationRequest } from "@/server/db/models";
import { refreshHash, resolveSessionExpiresAt } from "@/server/auth/tokens";
import { hashToken } from "@/server/auth/session";
import { objectId, pageParams } from "@/server/mobile/http";
import { HttpError } from "@/lib/errors";
import type { NextRequest } from "next/server";
import { isJobStale, JOB_SCHEDULES } from "@/server/jobs";
import { shouldSendNotificationChannel } from "@/server/notifications/notify";
import { applicationFilter, contactPhonePattern } from "@/server/mobile/organization-application-filter";

const stateEnum = (OrganizationRequest.schema.path("state") as unknown as { enumValues: string[] }).enumValues;

describe("case state machine", () => {
  it("only uses real states", () => {
    for (const [key, action] of Object.entries(CASE_ACTIONS)) {
      expect(stateEnum, `${key}.to`).toContain(action.to);
      for (const state of action.from) expect(stateEnum, `${key}.from ${state}`).toContain(state);
    }
  });

  it("never leaves a terminal state", () => {
    for (const [key, action] of Object.entries(CASE_ACTIONS)) for (const terminal of TERMINAL_STATES) expect(action.from, key).not.toContain(terminal);
  });

  it("only moves open cases, and reaches terminal states through explicit actions", () => {
    for (const action of Object.values(CASE_ACTIONS)) for (const state of action.from) expect(OPEN_STATES).toContain(state);
    expect(CASE_ACTIONS.complete.to).toBe("completed");
    expect(CASE_ACTIONS.decline.to).toBe("declined");
  });

  it("requires a reason for destructive or closing actions", () => {
    for (const key of ["decline", "complete", "release"]) expect(CASE_ACTIONS[key].reason).toBe("required");
  });

  it("restricts working a case to the assignee, and claiming to unassigned cases", () => {
    for (const key of ["start", "complete", "release"]) expect(CASE_ACTIONS[key].assigneeOnly).toBe(true);
    expect(CASE_ACTIONS.accept.claim).toBe(true);
    expect(CASE_ACTIONS.start.from).toEqual(["accepted"]);
    expect(CASE_ACTIONS.complete.from).toEqual(["in-progress"]);
  });

  it("cannot skip acceptance: nothing goes straight from submitted to in-progress or completed", () => {
    for (const key of ["start", "complete"]) expect(CASE_ACTIONS[key].from).not.toContain("submitted");
  });
});

describe("organization helpers", () => {
  it("maps application categories to operational types", () => {
    expect(orgTypeFromCategory("hospital-clinic")).toBe("hospital");
    expect(orgTypeFromCategory("ambulance")).toBe("ambulance");
    expect(orgTypeFromCategory("police-help-desk")).toBe("police");
    expect(orgTypeFromCategory("petrol-support")).toBe("support-point");
    expect(orgTypeFromCategory("anything-else")).toBe("other");
  });

  it("computes great-circle distance", () => {
    expect(distanceKm(28.6139, 77.209, 28.6139, 77.209)).toBeCloseTo(0, 5);
    expect(distanceKm(28.6139, 77.209, 19.076, 72.8777)).toBeGreaterThan(1100);
    expect(distanceKm(28.6139, 77.209, 19.076, 72.8777)).toBeLessThan(1200);
  });

  it("finds unclaimed application records using the verified phone, allowing separators but requiring the country code", () => {
    const filter = applicationFilter("user-id", "+919876543210");
    const legacy = filter.$or[1];
    expect(legacy.applicantId).toBeNull();
    expect(contactPhonePattern("+919876543210").test("+91 (98765) 43210")).toBe(true);
    expect(contactPhonePattern("+919876543210").test("+1 (98765) 43210")).toBe(false);
    expect(contactPhonePattern("").test("any phone")).toBe(false);
  });
});

describe("tokens and request helpers", () => {
  it("domain-separates refresh-token hashes from access-token hashes", () => {
    expect(refreshHash("same-value")).not.toBe(hashToken("same-value"));
    expect(refreshHash("same-value")).toBe(refreshHash("same-value"));
  });

  describe("session lifetime", () => {
    it("keeps a refresh family’s original maximum expiry when access tokens rotate", () => {
      const tokenCreatedAt = new Date("2025-12-01T00:00:00.000Z");
      const familyExpiresAt = new Date("2026-05-30T00:00:00.000Z");
      expect(resolveSessionExpiresAt(tokenCreatedAt, familyExpiresAt)).toBe(familyExpiresAt);
    });

    it("sets a six-month maximum for refresh families created before expiry metadata was added", () => {
      const tokenCreatedAt = new Date("2025-12-01T00:00:00.000Z");
      expect(resolveSessionExpiresAt(tokenCreatedAt)).toEqual(new Date("2026-05-30T00:00:00.000Z"));
    });
  });

  describe("scheduled job health", () => {
    it("flags jobs that have never run or missed twice their schedule", () => {
      const now = Date.now();
      const interval = JOB_SCHEDULES.find((job) => job.name === "process-notification-outbox")!.intervalMs;
      expect(isJobStale(undefined, interval, now)).toBe(true);
      expect(isJobStale(new Date(now - interval * 2 - 1), interval, now)).toBe(true);
      expect(isJobStale(new Date(now - interval), interval, now)).toBe(false);
    });

    describe("notification preference policy", () => {
      it("applies enabled and per-channel preferences but preserves unsilenceable safety notices", () => {
        expect(shouldSendNotificationChannel(undefined, "sms")).toBe(true);
        expect(shouldSendNotificationChannel({ enabled: false }, "in-app")).toBe(false);
        expect(shouldSendNotificationChannel({ enabled: true, channels: ["push"] }, "sms")).toBe(false);
        expect(shouldSendNotificationChannel({ enabled: false, channels: [] }, "in-app", true)).toBe(true);
      });
    });
  });

  it("rejects malformed identifiers as 404 without revealing why", () => {
    expect(() => objectId("not-an-id")).toThrow(HttpError);
    expect(() => objectId("507f1f77bcf86cd799439011")).not.toThrow();
  });

  it("clamps page size and rejects bad cursors", () => {
    const req = (query: string) => ({ nextUrl: new URL(`http://x/?${query}`) }) as unknown as NextRequest;
    expect(pageParams(req("limit=9999")).limit).toBe(100);
    expect(pageParams(req("limit=0")).limit).toBe(25);
    expect(() => pageParams(req("cursor=zzz"))).toThrow(HttpError);
  });
});
