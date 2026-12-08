import Constants from "expo-constants";

/** Backend origin. The app appends /api/v1. Accepts an origin or a full .../api/v1 URL. */
export function normalizeApiOrigin(raw: string | undefined | null): string {
  return (raw ?? "").trim().replace(/\/+$/, "").replace(/\/api\/v1$/, "");
}

function isLocalDevelopmentHost(origin: string): boolean {
  const match = /^http:\/\/([^/:]+)(:\d+)?$/.exec(origin);
  if (!match) return false;

  const host = match[1];
  if (!host) return false;
  if (host === "localhost" || host === "127.0.0.1" || host === "10.0.2.2") return true;

  const octets = host.split(".").map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;

  const [first, second] = octets;
  if (first === undefined || second === undefined) return false;

  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

export function assertSecureOrigin(origin: string, isDev: boolean): void {
  if (!origin) throw new Error("EXPO_PUBLIC_API_BASE_URL is not set. Copy .env.example and set the backend origin.");
  if (!/^https?:\/\//.test(origin)) throw new Error("The API origin must start with https://");
  const insecure = origin.startsWith("http://");
  const local = isLocalDevelopmentHost(origin);
  if (insecure && !(isDev && local)) throw new Error("The API origin must use HTTPS outside local development.");
}

const extra = (Constants.expoConfig?.extra ?? {}) as { apiBaseUrl?: string };

export const env = {
  apiOrigin: normalizeApiOrigin(process.env.EXPO_PUBLIC_API_BASE_URL ?? extra.apiBaseUrl),
  emergencyNumber: (process.env.EXPO_PUBLIC_EMERGENCY_NUMBER ?? "112").replace(/[^\d+]/g, "") || "112",
  consentVersion: process.env.EXPO_PUBLIC_CONSENT_VERSION ?? "2026-12",
  appVersion: Constants.expoConfig?.version ?? "0.0.0",
};
