import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Emergency, EmergencyRecipient } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { notifyUser } from "@/server/notifications/notify";

const MEANING = { seen: "has seen your alert", safe: "says you are safe or the situation is fine", "needs-help": "says they are worried and may need to reach you" } as const;

/** A registered contact responds to an alert. Only that exact recipient can respond, and the owner is told what they said. */
export const POST = route<{ emergencyId: string; recipientId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "emergency-ack", limit: 30 } });
  const { status } = await parseBody(request, z.object({ status: z.enum(["seen", "safe", "needs-help"]).default("seen") }));
  const { emergencyId, recipientId } = await params;
  const emergency = await Emergency.findOne({ _id: objectId(emergencyId, "Emergency"), state: { $nin: ["cancelled", "closed"] } }).select("ownerId").lean() as { ownerId: unknown } | null;
  if (!emergency) throw new HttpError(404, "NOT_FOUND", "An active emergency was not found.");
  const recipient = await EmergencyRecipient.findOneAndUpdate(
    { _id: objectId(recipientId, "Recipient"), emergencyId, recipientType: "user", recipientId: ctx.userId, state: { $in: ["queued", "sending", "sent", "provider-delivered", "acknowledged"] } },
    { $set: { state: "acknowledged", acknowledgedAt: new Date(), response: status } },
    { new: true },
  );
  if (!recipient) throw new HttpError(403, "FORBIDDEN", "Only the exact registered recipient can respond to this alert.");
  // One answer covers every channel the same person was alerted on, so a follow-up never chases someone who already replied.
  await EmergencyRecipient.updateMany({ emergencyId, recipientId: ctx.userId, state: { $in: ["queued", "sending", "sent", "provider-delivered"] } }, { $set: { state: "acknowledged", acknowledgedAt: new Date(), response: status } });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "emergency.recipient.acknowledged", resourceType: "emergency_recipient", resourceId: String(recipient._id), requestId: ctx.requestId, metadata: { status } });
  await notifyUser(String(emergency.ownerId), { type: "emergency.acknowledged", title: "A contact responded", body: `${ctx.user.displayName} ${MEANING[status]}.`, data: { emergencyId, response: status }, pushBody: "A trusted contact responded to your alert." });
  return success({ id: String(recipient._id), state: "acknowledged", response: status, acknowledgedAt: recipient.acknowledgedAt.toISOString() }, ctx.requestId);
});
