import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { LocationShare } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

export const POST = route<{ shareId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  await parseBody(request, z.object({ reason: z.string().trim().max(500).optional() }));
  const share = await LocationShare.findOneAndUpdate({ _id: objectId((await params).shareId, "Location share"), ownerId: ctx.userId, state: { $in: ["active", "paused"] } }, { $set: { state: "stopped", revokedAt: new Date() } }, { new: true });
  if (!share) throw new HttpError(404, "NOT_FOUND", "Active location share not found.");
  return success({ id: String(share._id), state: "stopped", revokedAt: share.revokedAt }, ctx.requestId);
});
