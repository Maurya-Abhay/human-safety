import { describe, expect, it } from "vitest";
import { mapVoiceStatus, twilioSignatureFor, validTwilioSignatureAny } from "@/server/voice/status";

describe("voice delivery reconciliation", () => {
  it("never reports a call as delivered before it completes", () => {
    for (const s of ["queued", "initiated", "ringing", "in-progress"]) expect(mapVoiceStatus(s).state).toBe("sent");
    expect(mapVoiceStatus("completed").state).toBe("provider-delivered");
  });
  it("maps unanswered and failed calls to failed with a reason", () => {
    expect(mapVoiceStatus("no-answer")).toEqual({ state: "failed", errorCode: "VOICE_NO_ANSWER" });
    expect(mapVoiceStatus("busy").state).toBe("failed");
    expect(mapVoiceStatus("failed").state).toBe("failed");
    expect(mapVoiceStatus("canceled").state).toBe("failed");
  });
  it("accepts only correctly signed callbacks", () => {
    const params = new URLSearchParams({ CallSid: "CA12345", CallStatus: "completed" });
    const url = "https://app.example.test/api/v1/webhooks/voice/twilio";
    const good = twilioSignatureFor("secret", url, params);
    expect(validTwilioSignatureAny("secret", ["http://internal/x", url], params, good)).toBe(true);
    expect(validTwilioSignatureAny("other", [url], params, good)).toBe(false);
    expect(validTwilioSignatureAny("secret", [url], new URLSearchParams({ CallSid: "CA12345", CallStatus: "failed" }), good)).toBe(false);
    expect(validTwilioSignatureAny("secret", [url], params, "")).toBe(false);
  });
});
