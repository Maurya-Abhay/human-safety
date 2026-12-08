import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { TrustedContact, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** People who added you as their trusted contact. `?state=invited` lists requests waiting for your answer. */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const state = request.nextUrl.searchParams.get("state") ?? "invited";
  if (!["invited", "active"].includes(state)) throw new HttpError(422, "INVALID_FILTER", "state must be invited or active.");
  const items = await TrustedContact.find({ contactUserId: ctx.userId, state }).sort({ createdAt: -1 }).limit(50).lean() as any[];
  const owners = await User.find({ _id: { $in: items.map((i) => i.ownerId) } }).select("displayName").lean() as any[];
  const names = new Map(owners.map((o) => [String(o._id), o.displayName]));
  return success({ items: items.map((i) => ({ id: String(i._id), ownerName: names.get(String(i.ownerId)) ?? "A HumanSafety user", relationship: i.relationship, state: i.state, voiceConsent: Boolean(i.voiceConsent), createdAt: i.createdAt.toISOString() })) }, ctx.requestId);
});
