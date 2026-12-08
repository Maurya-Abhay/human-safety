import type { NextRequest } from "next/server";
import { z } from "zod";
import { entitlementsFor } from "@/server/entitlements";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { LocationShare } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

const schema = z.object({
  state: z.enum(["active", "paused"]).optional(),
  precision: z.enum(["approximate", "precise"]).optional(),
  extendByMinutes: z.number().int().min(5).max(72 * 60).optional(),
});

/** Pause/resume, change precision, or extend. A share can never run longer than the plan limit (24 hours free, 72 hours VIP) from its start. */
export const PATCH = route<{ shareId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, schema);
  const share = await LocationShare.findOne({ _id: objectId((await params).shareId, "Location share"), ownerId: ctx.userId, state: { $in: ["active", "paused"] }, expiresAt: { $gt: new Date() } });
  if (!share) throw new HttpError(404, "NOT_FOUND", "Active location share not found.");
  if (body.state) share.state = body.state;
  if (body.precision) share.precision = body.precision;
  if (body.extendByMinutes) {
    const next = share.expiresAt.getTime() + body.extendByMinutes * 60_000;
    const maxHours = entitlementsFor(ctx.user).maxLocationShareHours;
    if (next - share.createdAt.getTime() > maxHours * 3600_000) throw new HttpError(422, "SHARE_TOO_LONG", `A share cannot run for more than ${maxHours} hours in total on your plan.`);
    share.expiresAt = new Date(next);
  }
  await share.save();
  return success({ id: String(share._id), state: share.state, precision: share.precision, expiresAt: share.expiresAt.toISOString() }, ctx.requestId);
});
