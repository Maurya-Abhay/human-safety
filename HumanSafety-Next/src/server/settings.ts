import "server-only";
import { connectDb } from "@/server/db/mongoose";
import { SystemSetting } from "@/server/db/models";

export type SettingDef =
  | { key: string; label: string; description: string; type: "integer"; min: number; max: number; defaultValue: number; unit: string }
  | { key: string; label: string; description: string; type: "boolean"; defaultValue: boolean; unit: string }
  | { key: string; label: string; description: string; type: "text" | "textarea" | "url"; defaultValue: string; maxLength: number; unit: string };

/** Only settings that running code actually reads belong here. */
export const settingDefs: SettingDef[] = [
  { key: "escalation.firstDelayMinutes", label: "Emergency follow-up delay", description: "Minutes an active emergency waits before the escalation job notifies trusted contacts again.", type: "integer", min: 1, max: 60, defaultValue: 5, unit: "minutes" },
  { key: "checkin.contactAlertDelayMinutes", label: "Missed check-in: wait before alerting contacts", description: "Minutes a missed check-in stays unanswered (after its grace period) before trusted contacts are told. The person is notified first.", type: "integer", min: 1, max: 120, defaultValue: 10, unit: "minutes" },
  { key: "mobileApp.version", label: "Current mobile app version", description: "Version shown on the public download page, for example 1.2.0.", type: "text", defaultValue: "", maxLength: 30, unit: "version" },
  { key: "mobileApp.downloadUrl", label: "Mobile app download link", description: "Public HTTPS link to the current official app download.", type: "url", defaultValue: "", maxLength: 2048, unit: "URL" },
  { key: "maintenance.enabled", label: "Maintenance mode", description: "Show a maintenance notice across public website pages.", type: "boolean", defaultValue: false, unit: "status" },
  { key: "maintenance.message", label: "Maintenance message", description: "Tell visitors what is under maintenance and when you expect service to return.", type: "textarea", defaultValue: "We are performing scheduled maintenance. Please check back soon.", maxLength: 500, unit: "message" },
];

export function settingDef(key: string) {
  return settingDefs.find((def) => def.key === key);
}

export async function getSettingNumber(key: string) {
  const def = settingDef(key);
  if (!def || def.type !== "integer") throw new Error(`Unknown integer setting ${key}`);
  await connectDb();
  const stored = await SystemSetting.findOne({ key }).select("value").lean() as { value?: unknown } | null;
  return typeof stored?.value === "number" && stored.value >= def.min && stored.value <= def.max ? stored.value : def.defaultValue;
}
