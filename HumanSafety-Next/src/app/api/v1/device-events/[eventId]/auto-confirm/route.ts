import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { userContext } from "@/server/mobile/context";
import { autoConfirmEvent } from "@/server/mobile/device-events";
import { objectId, route } from "@/server/mobile/http";

/**
 * The app calls this when the safety countdown reaches zero with no answer. It works only for an event that was armed with
 * `autoConfirmAfterSeconds` under the `auto-sos` consent, only after the deadline, and only while the person has not answered.
 */
export const POST = route<{ eventId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "device-event-auto", limit: 10 } });
  const result = await autoConfirmEvent(objectId((await params).eventId, "Event"), ctx.userId);
  if (result.outcome === "not-due") throw new HttpError(409, "COUNTDOWN_NOT_FINISHED", "The countdown has not finished yet.");
  if (result.outcome === "no-consent") throw new HttpError(403, "CONSENT_REQUIRED", "Automatic alerts are not allowed for this account.");
  if (result.outcome === "not-waiting") throw new HttpError(409, "INVALID_STATE", "This event is no longer waiting.");
  return success({ state: "confirmed", action: "emergency-created", emergencyId: result.emergencyId }, ctx.requestId);
});
