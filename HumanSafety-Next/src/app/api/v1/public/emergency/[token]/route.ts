import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Emergency, User } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { route } from "@/server/mobile/http";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";

/** Read-only, short-lived bearer link for one emergency. It exposes no phone numbers, free-text notes, or trusted-contact data. */
export const GET = route<{ token: string }>(async (request: NextRequest, { params }) => {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(404, "NOT_FOUND", "Emergency link is invalid or expired.");

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [byIp, byToken] = await Promise.all([
    enforceRateLimit(rateLimitKey("emergency-share-ip", ip), 30),
    enforceRateLimit(`emergency-share-token:${tokenHash}`, 30),
  ]);
  if (!byIp.success || !byToken.success) throw new HttpError(429, "RATE_LIMITED", "Too many requests. Try again shortly.");

  await connectDb();
  const emergency = await Emergency.findOne({
    $or: [
      { publicShareTokenHash: tokenHash, publicShareExpiresAt: { $gt: new Date() } },
      { publicShareAdditionalTokens: { $elemMatch: { hash: tokenHash, expiresAt: { $gt: new Date() } } } },
    ],
    publicShareRevokedAt: null,
  }).select("ownerId category state createdAt locationSnapshot lastLocationAt publicShareExpiresAt +publicShareTokenHash +publicShareAdditionalTokens").lean() as {
    _id: unknown; ownerId: unknown; category: string; state: string; createdAt: Date;
    locationSnapshot?: { lat?: number; lng?: number; accuracy?: number; capturedAt?: Date };
    lastLocationAt?: Date | null; publicShareExpiresAt: Date;
    publicShareTokenHash?: string | null;
    publicShareAdditionalTokens?: { hash: string; expiresAt: Date }[];
  } | null;

  if (!emergency) throw new HttpError(404, "NOT_FOUND", "Emergency link is invalid or expired.");
  const owner = await User.findOne({ _id: emergency.ownerId, status: "active" }).select("displayName").lean() as { displayName?: string } | null;
  if (!owner) throw new HttpError(404, "NOT_FOUND", "Emergency link is invalid or expired.");
  const expiresAt = emergency.publicShareTokenHash === tokenHash
    ? emergency.publicShareExpiresAt
    : emergency.publicShareAdditionalTokens?.find((item) => item.hash === tokenHash)?.expiresAt;
  if (!expiresAt) throw new HttpError(404, "NOT_FOUND", "Emergency link is invalid or expired.");

  const response = success({
    displayName: owner.displayName ?? "HumanSafety user",
    category: emergency.category,
    state: emergency.state,
    createdAt: emergency.createdAt.toISOString(),
    location: emergency.locationSnapshot?.lat !== undefined && emergency.locationSnapshot?.lng !== undefined ? {
      lat: emergency.locationSnapshot.lat,
      lng: emergency.locationSnapshot.lng,
      accuracy: emergency.locationSnapshot.accuracy ?? null,
      capturedAt: emergency.locationSnapshot.capturedAt?.toISOString?.() ?? emergency.lastLocationAt?.toISOString?.() ?? null,
    } : null,
    lastLocationAt: emergency.lastLocationAt?.toISOString?.() ?? null,
    expiresAt: expiresAt.toISOString(),
    notice: "This is a user-shared safety update, not confirmation that emergency services have been dispatched. If immediate help is needed, contact local emergency services.",
  });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
});
