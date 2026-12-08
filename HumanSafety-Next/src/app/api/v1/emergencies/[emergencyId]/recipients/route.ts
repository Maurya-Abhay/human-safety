import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Emergency, EmergencyRecipient } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Who was alerted and what happened. "queued" or "sent" is not "seen": only an acknowledgement is a person's response. */
export const GET = route<{ emergencyId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).emergencyId, "Emergency");
  if (!(await Emergency.exists({ _id: id, ownerId: ctx.userId }))) throw new HttpError(404, "NOT_FOUND", "Emergency not found.");
  const items = await EmergencyRecipient.find({ emergencyId: id }).limit(100).lean() as any[];
  return success({ items: items.map((x) => ({ id: String(x._id), channel: x.channel, state: x.state, response: x.response ?? null, acknowledgedAt: x.acknowledgedAt?.toISOString?.() ?? null })) }, ctx.requestId);
});
