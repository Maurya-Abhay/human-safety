import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { TrustedContact } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/** The invited person declines. */
export const POST = route<{ contactId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const item = await TrustedContact.findOneAndUpdate({ _id: objectId((await params).contactId, "Invitation"), contactUserId: ctx.userId, state: "invited" }, { $set: { state: "declined", consent: false } });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Pending trusted-contact invitation not found.");
  return success({ state: "declined" }, ctx.requestId);
});
