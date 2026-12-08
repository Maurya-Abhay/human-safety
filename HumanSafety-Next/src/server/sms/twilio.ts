import "server-only";
import { env } from "@/lib/env";

export async function sendSmsMessage(to: string, body: string) {
  if (env.SMS_PROVIDER !== "twilio" || !env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
    throw new Error("Twilio SMS is not configured.");
  }
  const credentials = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const form = new URLSearchParams({ To: to, From: env.TWILIO_FROM_NUMBER, Body: body });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { sid?: string; message?: string; code?: number };
  if (!response.ok || !result.sid) throw new Error(`Twilio SMS delivery failed (${response.status}).`);
  return { id: result.sid };
}
