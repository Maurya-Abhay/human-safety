import "server-only";
import { randomUUID } from "node:crypto";
import { Device, InAppNotification, NotificationOutbox, NotificationPreference, NotificationTemplate } from "@/server/db/models";
import { pushConfigured } from "@/server/push/fcm";
import { pushTokenHash } from "@/server/auth/tokens";
import { encryptSecret, decryptSecret } from "@/server/security/mfa";

export type NotifyInput = {
  type: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  /** Lock-screen text. Defaults to a generic line so private details are not shown on a locked phone. */
  pushBody?: string;
  templateKey?: string;
  templateVariables?: TemplateValues;
};

type Preference = { enabled?: boolean; channels?: string[] };
type TemplateValues = Record<string, string | number>;
type NotificationTemplateResult = { subject: string; body: string };
const UNSILENCEABLE_TYPES = new Set(["emergency.unacknowledged"]);

export function renderTemplateText(template: string, values: TemplateValues) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder,
  );
}

export async function renderNotificationTemplate(
  key: string,
  channel: "sms" | "email" | "in-app",
  values: TemplateValues,
  fallback: NotificationTemplateResult,
  locale = "en-IN",
): Promise<NotificationTemplateResult> {
  const template = await NotificationTemplate.findOne({ key, channel, locale, state: "active" })
    .select("subject body")
    .lean() as { subject?: string; body: string } | null;
  if (!template) return fallback;
  const subject = template.subject ? renderTemplateText(template.subject, values) : fallback.subject;
  const body = renderTemplateText(template.body, values);
  if (/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(subject) || /\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(body)) {
    console.error("Notification template has unresolved variables", { key, channel });
    return fallback;
  }
  return { subject, body };
}

export function shouldSendNotificationChannel(preference: Preference | undefined, channel: string, unsilenceable = false) {
  return unsilenceable || !preference || (preference.enabled !== false && (!preference.channels || preference.channels.includes(channel)));
}

export async function notificationChannelEnabled(userId: string, type: string, channel: string) {
  const item = await NotificationPreference.findOne({ ownerId: userId }).lean() as { preferences?: Record<string, Preference> } | null;
  return shouldSendNotificationChannel(item?.preferences?.[type], channel, UNSILENCEABLE_TYPES.has(type));
}

/**
 * Writes the in-app notification (the source of truth) and, when push is configured, queues one
 * push per active device. Queued is not delivered: the outbox job records provider acceptance.
 */
export async function notifyUser(userId: string, input: NotifyInput) {
  const prefs = await NotificationPreference.findOne({ ownerId: userId }).lean() as { preferences?: Record<string, Preference> } | null;
  const pref = prefs?.preferences?.[input.type];
  const unsilenceable = UNSILENCEABLE_TYPES.has(input.type);
  const inAppText = await renderNotificationTemplate(input.templateKey ?? input.type, "in-app", input.templateVariables ?? {}, {
    subject: input.title,
    body: input.body,
  });
  const notification = shouldSendNotificationChannel(pref, "in-app", unsilenceable)
    ? await InAppNotification.create({ userId, type: input.type, title: inAppText.subject, body: inAppText.body, data: input.data ?? {} })
    : null;
  if (!pushConfigured() || !shouldSendNotificationChannel(pref, "push", unsilenceable)) {
    return { id: notification ? String(notification._id) : null, pushQueued: 0 };
  }

  const devices = await Device.find({ userId, revokedAt: null, pushProvider: "fcm" }).select("+pushTokenEncrypted").limit(10).lean() as { _id: unknown; pushTokenEncrypted?: string }[];
  let pushQueued = 0;
  const notificationKey = notification ? String(notification._id) : randomUUID();
  for (const device of devices) {
    if (!device.pushTokenEncrypted) continue;
    let token: string;
    try { token = decryptSecret(device.pushTokenEncrypted); } catch { continue; }
    const message = JSON.stringify({
      title: input.title,
      body: input.pushBody ?? "Open HumanSafety to view details.",
      data: { ...(input.data ?? {}), ...(notification ? { notificationId: String(notification._id) } : {}), type: input.type },
    });
    await NotificationOutbox.updateOne(
      { idempotencyKey: `push:${notificationKey}:${device._id}` },
      { $setOnInsert: { idempotencyKey: `push:${notificationKey}:${device._id}`, channel: "push", recipientHash: pushTokenHash(token), recipientEncrypted: encryptSecret(`fcm:${token}`), messageEncrypted: encryptSecret(message), templateKey: input.type, state: "queued" } },
      { upsert: true },
    );
    pushQueued++;
  }
  return { id: notification ? String(notification._id) : null, pushQueued };
}
