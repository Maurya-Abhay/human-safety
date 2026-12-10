import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userContext: vi.fn(),
  createConsent: vi.fn(),
  disablePeerSupport: vi.fn(),
  auditPeerSupportConsentWithdrawal: vi.fn(),
  cancelPendingVoiceCallsForOwner: vi.fn(),
}));

vi.mock("@/server/db/models", () => ({
  AuditLog: { create: vi.fn() },
  ConsentRecord: { create: mocks.createConsent },
  FamilyJourney: { updateMany: vi.fn() },
  FamilyLocationShare: { updateMany: vi.fn() },
  FamilyMember: { updateMany: vi.fn() },
  FamilySafePlace: { updateMany: vi.fn() },
  SosPreference: { updateOne: vi.fn() },
}));
vi.mock("@/server/mobile/context", () => ({ userContext: mocks.userContext }));
vi.mock("@/server/mobile/consent", () => ({ consentTypes: ["peer-support", "peer-support-location", "voice-emergency-calls"] }));
vi.mock("@/server/mobile/peer-support", () => ({
  auditPeerSupportConsentWithdrawal: mocks.auditPeerSupportConsentWithdrawal,
  disablePeerSupport: mocks.disablePeerSupport,
}));
vi.mock("@/server/mobile/voice-alerts", () => ({ cancelPendingVoiceCallsForOwner: mocks.cancelPendingVoiceCallsForOwner }));
vi.mock("@/server/security/fingerprint", () => ({ fingerprint: vi.fn(() => "fingerprint") }));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/v1/privacy/consents/route";

describe("peer-support consent withdrawal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userContext.mockResolvedValue({ userId: "user-1", deviceId: null, requestId: "request-1" });
    mocks.createConsent.mockResolvedValue({ _id: "consent-1" });
  });

  async function record(type: "peer-support" | "peer-support-location" | "voice-emergency-calls", granted: boolean) {
    const request = new NextRequest("https://example.test/api/v1/privacy/consents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type, version: "v1", granted }),
    });
    return POST(request, { params: Promise.resolve({}) });
  }

  it("disables matching and closes accepted connections when peer-support consent is withdrawn", async () => {
    const response = await record("peer-support", false);
    expect(response.status).toBe(200);
    expect(mocks.disablePeerSupport).toHaveBeenCalledWith("user-1", true);
    expect(mocks.auditPeerSupportConsentWithdrawal).toHaveBeenCalledWith("user-1", "request-1");
  });

  it("removes availability when approximate-location consent is withdrawn", async () => {
    const response = await record("peer-support-location", false);
    expect(response.status).toBe(200);
    expect(mocks.disablePeerSupport).toHaveBeenCalledWith("user-1", false);
    expect(mocks.auditPeerSupportConsentWithdrawal).toHaveBeenCalledWith("user-1", "request-1");
  });

  it("does not disable peer support when an unrelated consent is withdrawn", async () => {
    await record("voice-emergency-calls", false);
    expect(mocks.disablePeerSupport).not.toHaveBeenCalled();
  });
});
