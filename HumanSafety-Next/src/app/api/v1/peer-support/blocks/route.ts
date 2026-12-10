import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PeerSupportBlock, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { blockPeerSupportUser } from "@/server/mobile/peer-support";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const blocks = await PeerSupportBlock.find({ blockerId: ctx.userId }).sort({ createdAt: -1 }).limit(100).select("blockedId createdAt").lean() as any[];
  const users = await User.find({ _id: { $in: blocks.map((item) => item.blockedId) } }).select("displayName").lean() as any[];
  const names = new Map(users.map((item) => [String(item._id), item.displayName]));
  return success({
    items: blocks.map((item) => ({ userId: String(item.blockedId), name: names.get(String(item.blockedId))?.trim().split(/\s+/)[0] ?? "Peer", createdAt: item.createdAt.toISOString() })),
  }, ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-block", limit: 20 } });
  const body = await parseBody(request, z.object({ userId: z.string() }).strict());
  const blockedId = objectId(body.userId, "Peer");
  if (blockedId === ctx.userId) throw new HttpError(422, "SELF_BLOCK_NOT_ALLOWED", "You cannot block yourself.");
  if (!(await User.exists({ _id: blockedId, status: "active" }))) throw new HttpError(404, "NOT_FOUND", "Peer not found.");
  await blockPeerSupportUser(ctx.userId, blockedId);
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "peer_support.user_blocked",
    resourceType: "peer_support_block",
    resourceId: blockedId,
    requestId: ctx.requestId,
  });
  return success({ blocked: true }, ctx.requestId);
});
