import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { PeerSupportBlock, PeerSupportProfile, PeerSupportRequest, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";
import {
  PEER_SUPPORT_TOPICS,
  currentlyConsentedUsers,
  distanceBand,
  distanceMeters,
  expireStalePeerSupportRequests,
  requirePeerSupportConsents,
} from "@/server/mobile/peer-support";

const querySchema = z.object({
  topic: z.enum(PEER_SUPPORT_TOPICS),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().int().min(1).max(50).default(25),
});

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "peer-support-matches", limit: 20 } });
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    throw new HttpError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "The match search is invalid.");
  }
  await requirePeerSupportConsents(ctx.userId);
  const now = new Date();
  await expireStalePeerSupportRequests();
  const [blocks, occupied] = await Promise.all([
    PeerSupportBlock.find({ $or: [{ blockerId: ctx.userId }, { blockedId: ctx.userId }] }).select("blockerId blockedId").lean() as Promise<{ blockerId: unknown; blockedId: unknown }[]>,
    PeerSupportRequest.distinct("supporterId", { status: { $in: ["pending", "accepted"] }, expiresAt: { $gt: now } }),
  ]);
  const excluded = new Set([ctx.userId, ...occupied.map(String)]);
  for (const block of blocks) {
    excluded.add(String(block.blockerId));
    excluded.add(String(block.blockedId));
  }
  const candidates = await PeerSupportProfile.find({
    userId: { $nin: [...excluded] },
    available: true,
    availableUntil: { $gt: now },
    topics: parsed.data.topic,
    matchPoint: {
      $near: {
        $geometry: { type: "Point", coordinates: [parsed.data.lng, parsed.data.lat] },
        $maxDistance: parsed.data.radiusKm * 1000,
      },
    },
  }).select("userId topics matchPoint").limit(30).lean() as {
    userId: unknown;
    topics: string[];
    matchPoint?: { coordinates?: number[] };
  }[];
  const ids = candidates.map((candidate) => String(candidate.userId));
  const [adultConsents, locationConsents, users] = await Promise.all([
    currentlyConsentedUsers(ids, "peer-support"),
    currentlyConsentedUsers(ids, "peer-support-location"),
    User.find({ _id: { $in: ids }, status: "active" }).select("_id displayName").lean() as Promise<{ _id: unknown; displayName: string }[]>,
  ]);
  const names = new Map(users.map((user) => [String(user._id), user.displayName]));
  const items = candidates.flatMap((candidate) => {
    const id = String(candidate.userId);
    const displayName = names.get(id);
    const coordinates = candidate.matchPoint?.coordinates;
    if (!adultConsents.has(id) || !locationConsents.has(id) || !displayName || !coordinates || coordinates.length < 2) return [];
    const meters = distanceMeters(
      { lat: parsed.data.lat, lng: parsed.data.lng },
      { lat: coordinates[1], lng: coordinates[0] },
    );
    return [{
      supporterId: id,
      firstName: displayName.trim().split(/\s+/)[0] || "Peer",
      topics: candidate.topics,
      distance: distanceBand(meters),
    }];
  });
  return success({
    items,
    radiusKm: parsed.data.radiusKm,
    notice: "Exact locations and phone numbers are hidden. Phone numbers are shared only after the supporter accepts your request.",
  }, ctx.requestId);
});
