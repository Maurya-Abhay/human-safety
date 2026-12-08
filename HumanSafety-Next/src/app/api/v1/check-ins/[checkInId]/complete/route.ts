import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { CheckIn } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { alertTrustedContacts } from "@/server/notifications/contacts";

/** "I'm safe": ends the check-in and stops any escalation. */
export const POST = route<{ checkInId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  await parseBody(request, z.object({ note: z.string().trim().max(500).optional() }));
  const item = await CheckIn.findOneAndUpdate({ _id: objectId((await params).checkInId, "Check-in"), ownerId: ctx.userId, state: { $in: ["scheduled", "reminded", "overdue", "snoozed"] } }, { $set: { state: "completed", completedAt: new Date() } }, { new: true });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Active check-in not found.");
  if (item.contactsAlertedAt) {
    // Contacts were told this person missed a check-in; tell them it is resolved.
    await alertTrustedContacts(ctx.userId, { keyPrefix: `checkin-safe:${item._id}`, type: "checkin.resolved", templateKey: "checkin-resolved", templateVariables: { name: ctx.user.displayName }, title: `${ctx.user.displayName} is safe`, message: `HumanSafety update: ${ctx.user.displayName} confirmed they are safe. No action is needed.`, pushBody: "A trusted contact confirmed they are safe.", data: { checkInId: String(item._id) } });
  }
  return success({ id: String(item._id), state: "completed", completedAt: item.completedAt.toISOString() }, ctx.requestId);
});
