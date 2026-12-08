import { createHmac, timingSafeEqual } from "node:crypto";

export type VoiceDeliveryState = "sent" | "provider-delivered" | "failed";

/**
 * Maps a Twilio CallStatus to HumanSafety's delivery vocabulary.
 * - "completed" means the call connected and ended normally: reported as provider-delivered (not "acknowledged":
 *   a call does not prove that a person understood it).
 * - busy / no-answer / failed / canceled are failures, with the Twilio status kept as the error code.
 * - queued / initiated / ringing / in-progress are still "sent" (handed to the provider), never "delivered".
 */
export function mapVoiceStatus(callStatus: string): { state: VoiceDeliveryState; errorCode?: string } {
  switch (callStatus) {
    case "completed": return { state: "provider-delivered" };
    case "busy": case "no-answer": case "failed": case "canceled": return { state: "failed", errorCode: `VOICE_${callStatus.toUpperCase().replace(/-/g, "_")}` };
    default: return { state: "sent" };
  }
}

/** Twilio request validation: HMAC-SHA1 over the full URL plus the sorted POST parameters. */
export function twilioSignatureFor(authToken: string, url: string, params: URLSearchParams) {
  let data = url;
  for (const key of [...new Set([...params.keys()])].sort()) for (const value of params.getAll(key).sort()) data += key + value;
  return createHmac("sha1", authToken).update(data, "utf8").digest("base64");
}

export function validTwilioSignatureAny(authToken: string, urls: string[], params: URLSearchParams, signature: string) {
  const given = Buffer.from(signature);
  return urls.some((url) => {
    const expected = Buffer.from(twilioSignatureFor(authToken, url, params));
    return expected.length === given.length && timingSafeEqual(expected, given);
  });
}
