import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildTestModeReport } from "@/server/mobile/test-mode";

describe("Emergency Test Mode", () => {
  it("never reports a real alert or any notification", () => {
    const report = buildTestModeReport({ activeContacts: 3, contactsWithVoiceConsent: 1, hasLocation: true, countdownSeconds: 15 });
    expect(report.realAlertSent).toBe(false);
    expect(report.notificationsSent).toBe(0);
    expect(report.test).toBe(true);
    expect(report.notice).toMatch(/No SMS, push, email, voice call/);
  });
  it("flags missing contacts, location and voice opt-in honestly", () => {
    const report = buildTestModeReport({ activeContacts: 0, contactsWithVoiceConsent: 0, hasLocation: false, countdownSeconds: 10 });
    const ok = Object.fromEntries(report.steps.map((s) => [s.key, s.ok]));
    expect(ok).toMatchObject({ contacts: false, location: false, voice: false, countdown: true });
    expect(report.summary).toMatch(/incomplete/);
  });
  it("the route is read-only: it imports no sending, outbox or emergency-creation code", () => {
    const source = readFileSync(path.resolve(__dirname, "../../src/app/api/v1/emergencies/test/route.ts"), "utf8");
    for (const forbidden of ["createEmergency", "notifications/", "outbox", "twilio", "fcm", "resend", "alertTrustedContacts", "mobile/emergency"]) {
      expect(source.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
    expect(source).not.toMatch(/\.(create|insertMany|updateOne|save)\(/);
    const logic = readFileSync(path.resolve(__dirname, "../../src/server/mobile/test-mode.ts"), "utf8");
    expect(logic).not.toMatch(/^import /m);
  });
});
