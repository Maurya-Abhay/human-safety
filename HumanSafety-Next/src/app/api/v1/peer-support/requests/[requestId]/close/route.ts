import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PeerSupportRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { notifyUser } from "@/server/notifications/notify";

export const POST = route<{ requestId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-close", limit: 20 } });
  const requestId = objectId((await params).requestId, "Peer-support request");
  const item = await PeerSupportRequest.findOneAndUpdate(
    {
      _id: requestId,
      $or: [{ requesterId: ctx.userId }, { supporterId: ctx.userId }],
      status: { $in: ["pending", "accepted"] },
    },
    { $set: { status: "closed", respondedAt: new Date() }, $unset: { requesterActive: 1, supporterActive: 1 } },
    { new: true },
  );
  if (!item) throw new HttpError(404, "NOT_FOUND", "Open peer-support connection not found.");
  const otherId = String(item.requesterId) === ctx.userId ? String(item.supporterId) : String(item.requesterId);
  await notifyUser(otherId, {
    type: "peer-support.closed",
    title: "Peer connection ended",
    body: "This peer-support connection is closed. Contact details are no longer available in HumanSafety.",
    data: { requestId: String(item._id) },
    pushBody: "A peer-support connection was closed.",
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "peer_support.connection_closed",
    resourceType: "peer_support_request",
    resourceId: requestId,
    requestId: ctx.requestId,
  });
  return success({ id: requestId, status: "closed" }, ctx.requestId);
});
