import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { LocationAccessLog, LocationPoint, LocationShare, TrustedContact } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
const coarse = (value: number) => Math.round(value * 100) / 100; // about 1 km

/**
 * Latest position for the owner or a current recipient. Expired, stopped and paused shares never return a position, a
 * recipient whose consent was withdrawn is refused, "approximate" shares are rounded to roughly 1 km, and each
 * recipient read is written to the access log the owner can review.
 */
export const GET = route<{ shareId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "location-read", limit: 60 } });
  const share = await LocationShare.findOne({ _id: objectId((await params).shareId, "Location share"), $or: [{ ownerId: ctx.userId }, { recipientIds: ctx.userId }] }).lean() as any;
  if (!share) throw new HttpError(404, "NOT_FOUND", "Authorized location share not found.");
  const isOwner = String(share.ownerId) === ctx.userId;
  if (!isOwner && !(await TrustedContact.exists({ ownerId: share.ownerId, contactUserId: ctx.userId, state: "active", consent: true }))) throw new HttpError(404, "NOT_FOUND", "Authorized location share not found.");

  if (share.state === "stopped" || share.state === "expired" || new Date(share.expiresAt).getTime() <= Date.now()) {
    if (share.state === "active") await LocationShare.updateOne({ _id: share._id, state: "active" }, { $set: { state: "expired" } });
    return success({ state: share.state === "stopped" ? "stopped" : "expired", latest: null, expiresAt: share.expiresAt }, ctx.requestId);
  }
  if (share.state !== "active") return success({ state: share.state, latest: null, expiresAt: share.expiresAt }, ctx.requestId);

  const point = await LocationPoint.findOne({ shareId: share._id }).sort({ capturedAt: -1 }).lean() as any;
  if (!isOwner) await LocationAccessLog.create({ shareId: share._id, ownerId: share.ownerId, readerId: ctx.userId, readerKind: "recipient" });
  const exact = share.precision === "precise" || isOwner;
  return success({
    state: "active", expiresAt: share.expiresAt, precision: share.precision,
    latest: point ? { lat: exact ? point.lat : coarse(point.lat), lng: exact ? point.lng : coarse(point.lng), accuracy: exact ? point.accuracy ?? null : null, capturedAt: point.capturedAt } : null,
  }, ctx.requestId);
});
