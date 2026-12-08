import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { PrivacyRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

export const POST = route<{ requestId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const updated = await PrivacyRequest.findOneAndUpdate(
    { _id: objectId((await params).requestId, "Request"), userId: ctx.userId, state: { $in: ["requested", "in-review", "ready"] } },
    { $set: { state: "cancelled" } },
    { new: true },
  );
  if (!updated) throw new HttpError(409, "INVALID_STATE", "This request can no longer be cancelled.");
  return success({ id: String(updated._id), state: "cancelled" }, ctx.requestId);
});
