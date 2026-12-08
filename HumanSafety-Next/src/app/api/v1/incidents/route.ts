import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { Incident } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { isoOrNull, paginate, parseBody, route } from "@/server/mobile/http";

const schema = z.object({ category: z.string().trim().min(2).max(100), description: z.string().trim().min(10).max(10000), consentDeclaration: z.literal(true) });

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await paginate(Incident, { reporterId: ctx.userId }, request, "category status createdAt", (x: any) => ({ id: String(x._id), category: x.category, status: x.status, createdAt: isoOrNull(x.createdAt) })), ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "incident-create", limit: 5 } });
  const body = await parseBody(request, schema);
  const report = await Incident.create({ reporterId: ctx.userId, category: body.category, description: body.description, status: "submitted", priority: "normal" });
  return success({ id: String(report._id), status: "submitted" }, ctx.requestId);
});
