import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CheckIn } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

const MAX_SNOOZES = 3;

/** Postpones a check-in. At most 3 snoozes, so a snooze can never be used to avoid ever checking in. */
export const POST = route<{ checkInId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { minutes } = await parseBody(request, z.object({ minutes: z.number().int().min(5).max(240) }));
  const item = await CheckIn.findOneAndUpdate(
    { _id: objectId((await params).checkInId, "Check-in"), ownerId: ctx.userId, state: { $in: ["scheduled", "reminded", "overdue", "snoozed"] }, snoozeCount: { $lt: MAX_SNOOZES } },
    { $set: { state: "snoozed", dueAt: new Date(Date.now() + minutes * 60_000) }, $inc: { snoozeCount: 1 } },
    { new: true },
  );
  if (!item) throw new HttpError(409, "SNOOZE_NOT_ALLOWED", `This check-in cannot be snoozed again (limit ${MAX_SNOOZES}) or is no longer open.`);
  return success({ id: String(item._id), state: "snoozed", dueAt: item.dueAt.toISOString(), snoozesLeft: MAX_SNOOZES - item.snoozeCount }, ctx.requestId);
});
