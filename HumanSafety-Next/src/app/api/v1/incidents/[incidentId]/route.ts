import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Incident } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route<{ incidentId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const doc = await Incident.findOne({ _id: objectId((await params).incidentId, "Report"), reporterId: ctx.userId }).lean() as any;
  if (!doc) throw new HttpError(404, "NOT_FOUND", "Report not found.");
  const closed = ["resolved", "dismissed"].includes(doc.status);
  return success({
    id: String(doc._id), category: doc.category, description: doc.description, status: doc.status, createdAt: doc.createdAt.toISOString(),
    needsInformation: doc.status === "more-information", outcome: closed ? doc.resolutionReason ?? null : null,
    additionalInformation: (doc.additionalInfo ?? []).map((i: any) => ({ text: i.text, at: i.at.toISOString() })),
  }, ctx.requestId);
});
