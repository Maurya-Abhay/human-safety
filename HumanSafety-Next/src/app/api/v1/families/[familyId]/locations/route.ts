import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { FamilyLocationAccessLog, FamilyLocationShare, FamilyMember, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

export const GET = route<{ familyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-location-read", limit: 60 } });
  const familyId = objectId((await params).familyId, "Family");
  if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) {
    throw new HttpError(404, "NOT_FOUND", "Family not found.");
  }
  const now = new Date();
  const shares = await FamilyLocationShare.find({
    familyId,
    recipientIds: ctx.userId,
    state: "active",
    expiresAt: { $gt: now },
  }).select("ownerId precision latestPoint expiresAt createdAt").limit(20).lean() as {
    _id: unknown;
    ownerId: unknown;
    precision: string;
    latestPoint?: { lat?: number; lng?: number; accuracy?: number; capturedAt?: Date };
    expiresAt: Date;
    createdAt: Date;
  }[];
  const activeOwners = await FamilyMember.find({
    familyId,
    userId: { $in: shares.map((share) => share.ownerId) },
    state: "active",
  }).distinct("userId");
  const activeOwnerIds = new Set(activeOwners.map(String));
  const visibleShares = shares.filter((share) => activeOwnerIds.has(String(share.ownerId)));
  const users = await User.find({ _id: { $in: visibleShares.map((share) => share.ownerId) } })
    .select("displayName")
    .lean() as { _id: unknown; displayName: string }[];
  const names = new Map(users.map((user) => [String(user._id), user.displayName]));
  if (visibleShares.length) {
    await FamilyLocationAccessLog.insertMany(visibleShares.map((share) => ({
      familyId,
      shareId: share._id,
      ownerId: share.ownerId,
      viewerId: ctx.userId,
      accessedAt: now,
    })));
  }
  return success({ items: visibleShares.map((share) => {
    const point = share.latestPoint?.capturedAt && Number.isFinite(share.latestPoint.lat) && Number.isFinite(share.latestPoint.lng)
      ? {
          lat: share.latestPoint.lat as number,
          lng: share.latestPoint.lng as number,
          accuracy: share.precision === "precise" ? share.latestPoint.accuracy ?? null : null,
          capturedAt: share.latestPoint.capturedAt.toISOString(),
        }
      : null;
    return {
      id: String(share._id),
      ownerName: names.get(String(share.ownerId)) ?? "Family member",
      precision: share.precision,
      latest: point,
      stale: !!point && now.getTime() - new Date(point.capturedAt).getTime() > 5 * 60_000,
      expiresAt: share.expiresAt.toISOString(),
    };
  }) }, ctx.requestId);
});
