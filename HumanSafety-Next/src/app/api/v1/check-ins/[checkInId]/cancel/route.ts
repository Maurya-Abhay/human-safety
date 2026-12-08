import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CheckIn } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

export const POST = route<{ checkInId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const item = await CheckIn.findOneAndUpdate({ _id: objectId((await params).checkInId, "Check-in"), ownerId: ctx.userId, state: { $in: ["scheduled", "reminded", "snoozed", "overdue"] } }, { $set: { state: "cancelled" } });
  if (!item) throw new HttpError(409, "INVALID_STATE", "This check-in can no longer be cancelled.");
  return success({ state: "cancelled" }, ctx.requestId);
});
