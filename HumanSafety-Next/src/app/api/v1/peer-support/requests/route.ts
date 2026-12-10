import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PeerSupportBlock, PeerSupportProfile, PeerSupportRequest, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";
import {
  PEER_SUPPORT_TOPICS,
  canRevealPeerPhone,
  coarseMatchPoint,
  currentlyConsentedUsers,
  expirePeerSupportRequestsFor,
  requirePeerSupportConsents,
} from "@/server/mobile/peer-support";
import { notifyUser } from "@/server/notifications/notify";

const requestSchema = z.object({
  supporterId: z.string().regex(/^[a-f\d]{24}$/i),
  topic: z.enum(PEER_SUPPORT_TOPICS),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  radiusKm: z.number().int().min(1).max(50).default(25),
}).strict();

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const now = new Date();
  await expirePeerSupportRequestsFor(ctx.userId);
  const items = await PeerSupportRequest.find({ $or: [{ requesterId: ctx.userId }, { supporterId: ctx.userId }] })
    .sort({ createdAt: -1 }).limit(50).lean() as any[];
  const peerIds = [...new Set(items.map((item) => String(item.requesterId) === ctx.userId ? String(item.supporterId) : String(item.requesterId)))];
  const users = await User.find({ _id: { $in: peerIds }, status: "active" }).select("_id displayName phone").lean() as { _id: unknown; displayName: string; phone: string }[];
  const byId = new Map(users.map((user) => [String(user._id), user]));
  const [blocks, activeConsents] = await Promise.all([
    PeerSupportBlock.find({
      $or: [
        { blockerId: ctx.userId, blockedId: { $in: peerIds } },
        { blockedId: ctx.userId, blockerId: { $in: peerIds } },
      ],
    }).select("blockerId blockedId").lean() as Promise<{ blockerId: unknown; blockedId: unknown }[]>,
    currentlyConsentedUsers([ctx.userId, ...peerIds], "peer-support"),
  ]);
  const blocked = new Set(blocks.flatMap((item) => [String(item.blockerId), String(item.blockedId)]));
  return success({
    items: items.map((item) => {
      const requesterId = String(item.requesterId);
      const supporterId = String(item.supporterId);
      const peerId = requesterId === ctx.userId ? supporterId : requesterId;
      const peer = byId.get(peerId);
      const accepted = canRevealPeerPhone({
        status: item.status,
        expiresAt: item.expiresAt,
        blocked: blocked.has(peerId),
        requesterConsented: activeConsents.has(requesterId),
        supporterConsented: activeConsents.has(supporterId),
      }, now);
      const status = item.status === "accepted" && blocked.has(peerId) ? "blocked"
        : item.status === "accepted" && (!activeConsents.has(ctx.userId) || !activeConsents.has(peerId)) ? "closed"
          : item.status;
      return {
        id: String(item._id),
        direction: requesterId === ctx.userId ? "outgoing" : "incoming",
        peerId,
        peerName: peer?.displayName.trim().split(/\s+/)[0] || "Peer",
        peerPhone: accepted ? peer?.phone ?? null : null,
        topic: item.topic,
        status,
        createdAt: item.createdAt.toISOString(),
        expiresAt: item.expiresAt.toISOString(),
      };
    }),
  }, ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-request", limit: 5 } });
  const body = await parseBody(request, requestSchema);
  await requirePeerSupportConsents(ctx.userId);
  const supporterId = body.supporterId;
  if (supporterId === ctx.userId) throw new HttpError(422, "SELF_MATCH_NOT_ALLOWED", "You cannot request yourself.");
  await Promise.all([expirePeerSupportRequestsFor(ctx.userId), expirePeerSupportRequestsFor(supporterId)]);
  const now = new Date();
  const point = coarseMatchPoint(body.location.lat, body.location.lng);
  const [profile, blocked] = await Promise.all([
    PeerSupportProfile.findOne({
      userId: supporterId,
      available: true,
      availableUntil: { $gt: now },
      topics: body.topic,
      matchPoint: { $near: { $geometry: point, $maxDistance: body.radiusKm * 1000 } },
    }).select("userId adultAttestedAt"),
    PeerSupportBlock.exists({
      $or: [
        { blockerId: ctx.userId, blockedId: supporterId },
        { blockerId: supporterId, blockedId: ctx.userId },
      ],
    }),
  ]);
  if (!profile || blocked || !profile.adultAttestedAt) throw new HttpError(404, "MATCH_NOT_AVAILABLE", "This peer is no longer available for that match.");
  const consented = await currentlyConsentedUsers([supporterId], "peer-support");
  const locationConsented = await currentlyConsentedUsers([supporterId], "peer-support-location");
  if (!consented.has(supporterId) || !locationConsented.has(supporterId)) {
    await PeerSupportProfile.updateOne({ userId: supporterId }, { $set: { available: false }, $unset: { matchPoint: 1, availableUntil: 1 } });
    throw new HttpError(404, "MATCH_NOT_AVAILABLE", "This peer is no longer available for that match.");
  }
  if (!(await User.exists({ _id: supporterId, status: "active" }))) throw new HttpError(404, "MATCH_NOT_AVAILABLE", "This peer is no longer available for that match.");

  let created;
  try {
    created = await PeerSupportRequest.create({
      requesterId: ctx.userId,
      supporterId,
      topic: body.topic,
      status: "pending",
      requesterActive: true,
      supporterActive: true,
      expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "PEER_SUPPORT_BUSY", "You or this peer already has an open peer-support request.");
    throw error;
  }
  await notifyUser(supporterId, {
    type: "peer-support.request",
    title: "Peer-support request",
    body: "An adult HumanSafety user requested a non-emergency peer connection. Review it before accepting.",
    data: { requestId: String(created._id) },
    pushBody: "A peer-support request is waiting for your review.",
  });
  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "peer_support.requested",
    resourceType: "peer_support_request",
    resourceId: String(created._id),
    requestId: ctx.requestId,
    metadata: { topic: body.topic },
  });
  return success({ id: String(created._id), status: "pending", expiresAt: created.expiresAt.toISOString() }, ctx.requestId);
});
