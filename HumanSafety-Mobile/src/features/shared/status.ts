import type { Tone } from "@/components/ui";
import type { TKey } from "@/localization/en";

/** Fixed semantic map: the same state always has the same tone and wording. */
export const recipientTone: Record<string, Tone> = { queued: "neutral", sending: "info", sent: "info", "provider-delivered": "success", acknowledged: "success", failed: "danger", cancelled: "neutral", expired: "neutral" };
export const requestTone: Record<string, Tone> = { submitted: "info", queued: "info", delivered: "info", acknowledged: "info", accepted: "success", "in-progress": "success", completed: "success", declined: "danger", cancelled: "neutral", expired: "neutral", "delivery-failed": "danger" };
export const emergencyTone: Record<string, Tone> = { created: "info", active: "danger", cancelled: "neutral", closed: "success" };
export const checkInTone: Record<string, Tone> = { scheduled: "info", reminded: "warning", snoozed: "info", overdue: "warning", completed: "success", cancelled: "neutral" };
export const keyOf = (prefix: string, value: string) => `${prefix}.${value}` as TKey;
