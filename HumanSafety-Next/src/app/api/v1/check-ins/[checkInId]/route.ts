import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CheckIn } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

const schema = z.object({ title: z.string().trim().min(2).max(150).optional(), dueAt: z.string().datetime().optional(), graceMinutes: z.number().int().min(0).max(1440).optional() });

/** Edits a check-in that has not yet started escalating. Moving the time resets it to scheduled. */
export const PATCH = route<{ checkInId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const { dueAt, ...rest } = await parseBody(request, schema);
  if (dueAt && new Date(dueAt).getTime() < Date.now() - 60_000) throw new HttpError(422, "DUE_IN_THE_PAST", "dueAt must be in the future.");
  const item = await CheckIn.findOneAndUpdate({ _id: objectId((await params).checkInId, "Check-in"), ownerId: ctx.userId, state: { $in: ["scheduled", "reminded", "snoozed"] } }, { $set: { ...rest, ...(dueAt ? { dueAt: new Date(dueAt), state: "scheduled" } : {}) } }, { new: true });
  if (!item) throw new HttpError(409, "INVALID_STATE", "This check-in can no longer be edited.");
  return success({ id: String(item._id), state: item.state, dueAt: item.dueAt.toISOString() }, ctx.requestId);
});
