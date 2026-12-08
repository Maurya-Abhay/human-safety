import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Incident } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

/** Supplies the extra detail a moderator asked for; the report returns to review. */
export const POST = route<{ incidentId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "incident-info", limit: 10 } });
  const { text } = await parseBody(request, z.object({ text: z.string().trim().min(5).max(5000) }));
  const updated = await Incident.findOneAndUpdate({ _id: objectId((await params).incidentId, "Report"), reporterId: ctx.userId, status: "more-information" }, { $set: { status: "under-review" }, $push: { additionalInfo: { text, at: new Date() } } });
  if (!updated) throw new HttpError(409, "INVALID_STATE", "No additional information is being requested for this report.");
  return success({ status: "under-review" }, ctx.requestId);
});
