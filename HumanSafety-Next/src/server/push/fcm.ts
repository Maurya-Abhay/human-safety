import "server-only";
import { createSign } from "node:crypto";
import { env } from "@/lib/env";

export class PushError extends Error {
  constructor(public code: "PUSH_NOT_CONFIGURED" | "PUSH_TOKEN_INVALID" | "PUSH_PROVIDER_ERROR", message: string) {
    super(message);
  }
}

export type PushPayload = { title: string; body: string; data?: Record<string, string> };

export const pushConfigured = () => env.PUSH_PROVIDER === "fcm" && Boolean(env.FCM_PROJECT_ID && env.FCM_CLIENT_EMAIL && env.FCM_PRIVATE_KEY);

let cached: { token: string; expiresAt: number } | null = null;

const b64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

async function accessToken() {
  if (cached && cached.expiresAt - 60_000 > Date.now()) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({
    iss: env.FCM_CLIENT_EMAIL, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }))}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign((env.FCM_PRIVATE_KEY ?? "").replace(/\\n/g, "\n")).toString("base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new PushError("PUSH_PROVIDER_ERROR", `FCM authentication failed (${response.status}).`);
  const json = await response.json() as { access_token: string; expires_in: number };
  cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

/** Sends one message through FCM HTTP v1. "Accepted by FCM" is not "delivered to the device". */
export async function sendFcm(token: string, payload: PushPayload) {
  if (!pushConfigured()) throw new PushError("PUSH_NOT_CONFIGURED", "Push provider is not configured.");
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${env.FCM_PROJECT_ID}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, notification: { title: payload.title, body: payload.body }, data: payload.data ?? {}, android: { priority: "HIGH", notification: { channel_id: payload.data?.type?.startsWith("emergency.") || payload.data?.type === "case.new" ? "safety-alerts" : "default" } }, apns: { headers: { "apns-priority": "10" } } } }),
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404 || response.status === 400) {
    const detail = await response.text();
    if (/UNREGISTERED|INVALID_ARGUMENT|NOT_FOUND/.test(detail)) throw new PushError("PUSH_TOKEN_INVALID", "The device token is no longer valid.");
  }
  if (!response.ok) throw new PushError("PUSH_PROVIDER_ERROR", `FCM rejected the message (${response.status}).`);
  const json = await response.json() as { name?: string };
  return { id: json.name ?? "fcm" };
}
