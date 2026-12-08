import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { TrustedContact } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/** An active trusted contact withdraws their consent and stops receiving alerts and location shares. */
export const POST = route<{ contactId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const item = await TrustedContact.findOneAndUpdate({ _id: objectId((await params).contactId, "Contact"), contactUserId: ctx.userId, state: "active" }, { $set: { state: "removed", consent: false } });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Active trusted contact link not found.");
  return success({ left: true }, ctx.requestId);
});
