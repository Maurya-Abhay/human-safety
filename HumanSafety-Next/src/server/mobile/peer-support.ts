import "server-only";
import { HttpError } from "@/lib/errors";
import { AuditLog, ConsentRecord, PeerSupportBlock, PeerSupportProfile, PeerSupportRequest } from "@/server/db/models";
import { hasConsent } from "@/server/mobile/consent";
import { PEER_SUPPORT_TOPICS } from "@/server/mobile/peer-support-policy";
export { PEER_SUPPORT_REPORT_CATEGORIES, PEER_SUPPORT_TOPICS } from "@/server/mobile/peer-support-policy";
export { canRevealPeerPhone, coarseMatchPoint, distanceBand, distanceMeters } from "@/server/mobile/peer-support-policy";
export type PeerSupportTopic = (typeof PEER_SUPPORT_TOPICS)[number];

export async function requirePeerSupportConsents(userId: string, location = true) {
  if (!(await hasConsent(userId, "peer-support"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record adult peer-support consent before using this feature.");
  if (location && !(await hasConsent(userId, "peer-support-location"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record approximate-location consent before using nearby peer support.");
}

export async function currentlyConsentedUsers(userIds: string[], type: "peer-support" | "peer-support-location") {
  if (!userIds.length) return new Set<string>();
  const records = await ConsentRecord.find({ userId: { $in: userIds }, type })
    .sort({ createdAt: -1, _id: -1 })
    .select("userId granted")
    .lean() as { userId: unknown; granted: boolean }[];
  const latest = new Map<string, boolean>();
  for (const record of records) {
    const userId = String(record.userId);
    if (!latest.has(userId)) latest.set(userId, record.granted);
  }
  return new Set([...latest].filter(([, granted]) => granted).map(([userId]) => userId));
}

export async function expirePeerSupportRequestsFor(userId: string) {
  const now = new Date();
  await PeerSupportRequest.updateMany(
    { $or: [{ requesterId: userId }, { supporterId: userId }], status: { $in: ["pending", "accepted"] }, expiresAt: { $lte: now } },
    { $set: { status: "expired" }, $unset: { requesterActive: 1, supporterActive: 1 } },
  );
}

export async function expireStalePeerSupportRequests() {
  await PeerSupportRequest.updateMany(
    { status: { $in: ["pending", "accepted"] }, expiresAt: { $lte: new Date() } },
    { $set: { status: "expired" }, $unset: { requesterActive: 1, supporterActive: 1 } },
  );
}

export async function disablePeerSupport(userId: string, closeAccepted = false) {
  await PeerSupportProfile.updateOne(
    { userId },
    { $set: { available: false }, $unset: { matchPoint: 1, availableUntil: 1 } },
  );
  const states = closeAccepted ? ["pending", "accepted"] : ["pending"];
  const active = await PeerSupportRequest.find({
    $or: [{ requesterId: userId }, { supporterId: userId }],
    status: { $in: states },
  }).select("_id").lean() as { _id: unknown }[];
  if (active.length) {
    await PeerSupportRequest.updateMany(
      { _id: { $in: active.map((request) => request._id) }, status: { $in: states } },
      { $set: { status: "closed" }, $unset: { requesterActive: 1, supporterActive: 1 } },
    );
  }
}

export async function blockPeerSupportUser(blockerId: string, blockedId: string) {
  await PeerSupportBlock.updateOne(
    { blockerId, blockedId },
    { $setOnInsert: { blockerId, blockedId } },
    { upsert: true },
  );
  await PeerSupportRequest.updateMany(
    {
      $or: [
        { requesterId: blockerId, supporterId: blockedId },
        { requesterId: blockedId, supporterId: blockerId },
      ],
      status: { $in: ["pending", "accepted"] },
    },
    { $set: { status: "blocked" }, $unset: { requesterActive: 1, supporterActive: 1 } },
  );
}

export async function auditPeerSupportConsentWithdrawal(userId: string, requestId: string) {
  await AuditLog.create({
    actorId: userId,
    actorType: "user",
    action: "peer_support.consent_withdrawn",
    resourceType: "peer_support",
    requestId,
  });
}
