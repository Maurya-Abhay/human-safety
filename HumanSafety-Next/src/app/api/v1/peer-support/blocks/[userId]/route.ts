import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { AuditLog, PeerSupportBlock } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

export const DELETE = route<{ userId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-block", limit: 20 } });
  const userId = objectId((await params).userId, "Peer");
  const removed = await PeerSupportBlock.findOneAndDelete({ blockerId: ctx.userId, blockedId: userId });
  if (removed) {
    await AuditLog.create({
      actorId: ctx.userId,
      actorType: "user",
      action: "peer_support.user_unblocked",
      resourceType: "peer_support_block",
      resourceId: userId,
      requestId: ctx.requestId,
    });
  }
  return success({ unblocked: Boolean(removed) }, ctx.requestId);
});
