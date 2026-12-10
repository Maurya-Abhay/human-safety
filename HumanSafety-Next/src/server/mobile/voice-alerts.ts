import "server-only";
import { Emergency, EmergencyRecipient, NotificationOutbox } from "@/server/db/models";

export async function cancelPendingVoiceCallsForOwner(ownerId: string) {
  const emergencyIds = await Emergency.distinct("_id", { ownerId, state: "active" });
  if (!emergencyIds.length) return 0;
  return cancelPending({ emergencyId: { $in: emergencyIds } });
}

export async function cancelPendingVoiceCallsForContact(contactId: string) {
  return cancelPending({ trustedContactId: contactId });
}

export async function cancelPendingVoiceCallsForEmergency(emergencyId: string) {
  return cancelPending({ emergencyId });
}

async function cancelPending(filter: Record<string, unknown>) {
  const recipients = await EmergencyRecipient.find({ ...filter, channel: "voice", state: "queued" })
    .select("_id outboxId")
    .lean() as { _id: unknown; outboxId?: unknown }[];
  if (!recipients.length) return 0;
  const recipientIds = recipients.map((item) => item._id);
  const outboxIds = recipients.map((item) => item.outboxId).filter(Boolean);
  await Promise.all([
    outboxIds.length
      ? NotificationOutbox.updateMany({ _id: { $in: outboxIds }, state: "queued" }, { $set: { state: "cancelled", nextAttemptAt: null } })
      : Promise.resolve(),
    EmergencyRecipient.updateMany({ _id: { $in: recipientIds }, state: "queued" }, { $set: { state: "cancelled" } }),
  ]);
  return recipients.length;
}
