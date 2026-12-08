import "server-only";
import { ConsentRecord } from "@/server/db/models";

export const consentTypes = ["terms", "privacy-policy", "location-sharing", "family-location-sharing", "family-emergency-alerts", "emergency-contact-alerts", "voice-emergency-calls", "peer-support", "peer-support-location", "device-events", "medical-details-sharing", "ai-assistant", "auto-sos", "organization-auto-share"] as const;
export type ConsentType = (typeof consentTypes)[number];

/** Current state of one consent: the newest ledger entry wins. Missing means not granted. */
export async function hasConsent(userId: string, type: ConsentType) {
  const latest = await ConsentRecord.findOne({ userId, type }).sort({ createdAt: -1, _id: -1 }).select("granted").lean() as { granted: boolean } | null;
  return latest?.granted === true;
}
