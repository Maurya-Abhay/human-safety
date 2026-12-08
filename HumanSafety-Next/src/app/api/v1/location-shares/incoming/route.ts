import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { LocationShare, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Location shares other people started with me that are still running. Open one with `GET /location-shares/{id}/latest`. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const shares = await LocationShare.find({ recipientIds: ctx.userId, state: { $in: ["active", "paused"] }, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).limit(50).select("ownerId purpose precision state expiresAt createdAt").lean() as any[];
  const owners = await User.find({ _id: { $in: shares.map((s) => s.ownerId) } }).select("displayName").lean() as any[];
  const name = new Map(owners.map((o) => [String(o._id), o.displayName]));
  return success({ items: shares.map((s) => ({ id: String(s._id), ownerName: name.get(String(s.ownerId)) ?? "Someone", purpose: s.purpose, precision: s.precision, state: s.state, expiresAt: s.expiresAt.toISOString(), createdAt: s.createdAt.toISOString() })) }, ctx.requestId);
});
