import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { DeviceEvent } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/** "I'm fine": the suspected event is closed and no one is alerted. */
export const POST = route<{ eventId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const updated = await DeviceEvent.findOneAndUpdate({ _id: objectId((await params).eventId, "Event"), userId: ctx.userId, state: "received" }, { $set: { state: "dismissed", resolvedAt: new Date() } });
  if (!updated) throw new HttpError(409, "INVALID_STATE", "This event is no longer waiting for confirmation.");
  return success({ state: "dismissed" }, ctx.requestId);
});
