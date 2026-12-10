import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PeerSupportRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { notifyUser } from "@/server/notifications/notify";

export const POST = route<{ requestId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-respond", limit: 20 } });
  const requestId = objectId((await params).requestId, "Peer-support request");
  const declined = await PeerSupportRequest.findOneAndUpdate(
    { _id: requestId, supporterId: ctx.userId, status: "pending", expiresAt: { $gt: new Date() } },
    { $set: { status: "declined", respondedAt: new Date() }, $unset: { requesterActive: 1, supporterActive: 1 } },
    { new: true },
  );
  if (!declined) throw new HttpError(404, "NOT_FOUND", "Pending peer-support request not found.");
  await notifyUser(String(declined.requesterId), {
    type: "peer-support.declined",
    title: "Peer-support request declined",
    body: "The peer was unavailable for this request. You can try another match.",
    data: { requestId: String(declined._id) },
    pushBody: "A peer-support request has an update.",
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "peer_support.request_declined",
    resourceType: "peer_support_request",
    resourceId: requestId,
    requestId: ctx.requestId,
  });
  return success({ id: requestId, status: "declined" }, ctx.requestId);
});
