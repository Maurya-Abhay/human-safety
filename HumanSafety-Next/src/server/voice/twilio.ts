import "server-only";
import { env } from "@/lib/env";

export function voiceCallsConfigured() {
  return env.VOICE_PROVIDER === "twilio"
    && Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER);
}

export async function sendVoiceCall(to: string) {
  const accountSid = env.TWILIO_ACCOUNT_SID;
  const authToken = env.TWILIO_AUTH_TOKEN;
  const fromNumber = env.TWILIO_FROM_NUMBER;
  if (env.VOICE_PROVIDER !== "twilio" || !accountSid || !authToken || !fromNumber) {
    throw new Error("Twilio voice calls are not configured.");
  }
  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const twiml = "<Response><Say voice=\"alice\" language=\"en-US\">Automated HumanSafety alert. A trusted contact has sent you a safety alert. Open the HumanSafety app or contact the person directly. This call does not confirm that emergency services have been dispatched.</Say></Response>";
  const form = new URLSearchParams({ To: to, From: fromNumber, Twiml: twiml });
  // Real call outcomes (answered, busy, no-answer, failed) come back here so delivery is reconciled, not assumed.
  form.set("StatusCallback", `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/v1/webhooks/voice/twilio`);
  form.set("StatusCallbackMethod", "POST");
  for (const event of ["ringing", "answered", "completed"]) form.append("StatusCallbackEvent", event);
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { sid?: string };
  if (!response.ok || !result.sid) throw new Error(`Twilio voice call failed (${response.status}).`);
  return { id: result.sid };
}
