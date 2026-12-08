import type { NextRequest } from "next/server";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { success } from "@/lib/http";
import { InAppNotification } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";

const schema = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ ids: z.array(z.string().refine((v) => isValidObjectId(v), "Invalid notification id.")).min(1).max(100) }),
]);

/** Marks notifications read. Always scoped to the caller, so another user's ids simply match nothing. */
export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const body = await parseBody(request, schema);
  const filter = "all" in body ? { userId: ctx.userId, readAt: null } : { userId: ctx.userId, _id: { $in: body.ids }, readAt: null };
  const result = await InAppNotification.updateMany(filter, { $set: { readAt: new Date() } });
  return success({ updated: result.modifiedCount }, ctx.requestId);
});
