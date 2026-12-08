import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { LocationAccessLog, LocationShare, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Who looked at your location and when. Only the owner can read it. */
export const GET = route<{ shareId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).shareId, "Location share");
  if (!(await LocationShare.exists({ _id: id, ownerId: ctx.userId }))) throw new HttpError(404, "NOT_FOUND", "Location share not found.");
  const logs = await LocationAccessLog.find({ shareId: id }).sort({ at: -1 }).limit(100).lean() as any[];
  const users = await User.find({ _id: { $in: logs.map((l) => l.readerId) } }).select("displayName").lean() as any[];
  const names = new Map(users.map((u) => [String(u._id), u.displayName]));
  return success({ items: logs.map((l) => ({ reader: names.get(String(l.readerId)) ?? "Unknown", kind: l.readerKind, at: l.at.toISOString() })) }, ctx.requestId);
});
