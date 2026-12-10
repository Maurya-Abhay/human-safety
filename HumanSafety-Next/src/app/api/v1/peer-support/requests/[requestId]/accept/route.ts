import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PeerSupportBlock, PeerSupportRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { currentlyConsentedUsers, expirePeerSupportRequestsFor } from "@/server/mobile/peer-support";
import { notifyUser } from "@/server/notifications/notify";

export const POST = route<{ requestId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-respond", limit: 20 } });
  const requestId = objectId((await params).requestId, "Peer-support request");
  await expirePeerSupportRequestsFor(ctx.userId);
  const item = await PeerSupportRequest.findOne({ _id: requestId, supporterId: ctx.userId, status: "pending", expiresAt: { $gt: new Date() } }).lean() as { requesterId: unknown } | null;
  if (!item) throw new HttpError(404, "NOT_FOUND", "Pending peer-support request not found.");
  const requesterId = String(item.requesterId);
  const [blocked, consented] = await Promise.all([
    PeerSupportBlock.exists({
      $or: [
        { blockerId: ctx.userId, blockedId: requesterId },
        { blockerId: requesterId, blockedId: ctx.userId },
      ],
    }),
    currentlyConsentedUsers([ctx.userId, requesterId], "peer-support"),
  ]);
  if (blocked || !consented.has(ctx.userId) || !consented.has(requesterId)) {
    throw new HttpError(409, "PEER_SUPPORT_NOT_AVAILABLE", "This request can no longer be accepted.");
  }
  const now = new Date();
  const accepted = await PeerSupportRequest.findOneAndUpdate(
    { _id: requestId, supporterId: ctx.userId, status: "pending", expiresAt: { $gt: now } },
    { $set: { status: "accepted", acceptedAt: now, expiresAt: new Date(now.getTime() + 2 * 60 * 60 * 1000) } },
    { new: true },
  );
  if (!accepted) throw new HttpError(409, "PEER_SUPPORT_NOT_AVAILABLE", "This request has expired or changed.");
  await notifyUser(requesterId, {
    type: "peer-support.accepted",
    title: "Peer-support request accepted",
    body: "Your peer connection is ready. Open HumanSafety to view the contact details.",
    data: { requestId: String(accepted._id) },
    pushBody: "Your peer-support request was accepted.",
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "peer_support.request_accepted",
    resourceType: "peer_support_request",
    resourceId: requestId,
    requestId: ctx.requestId,
  });
  return success({ id: requestId, status: "accepted", expiresAt: accepted.expiresAt.toISOString() }, ctx.requestId);
});
