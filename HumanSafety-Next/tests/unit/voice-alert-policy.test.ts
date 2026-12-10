import { describe, expect, it } from "vitest";
import { isVoiceAlertEligible } from "@/server/mobile/voice-alert-policy";

const optedIn = {
  senderEnabled: true,
  senderConsent: true,
  providerConfigured: true,
  recipientConsent: true,
  registeredRecipient: true,
};

describe("automated voice-alert eligibility", () => {
  it("requires both parties' consent, an enabled sender preference, and a configured provider", () => {
    expect(isVoiceAlertEligible(optedIn)).toBe(true);
    for (const key of ["senderEnabled", "senderConsent", "providerConfigured", "recipientConsent", "registeredRecipient"] as const) {
      expect(isVoiceAlertEligible({ ...optedIn, [key]: false }), key).toBe(false);
    }
  });
});
