import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { SupportMessage, SupportTicket } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { isoOrNull, paginate, parseBody, route } from "@/server/mobile/http";

const schema = z.object({ category: z.string().trim().min(2).max(100), subject: z.string().trim().min(2).max(200), message: z.string().trim().min(1).max(5000).optional() });

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await paginate(SupportTicket, { requesterId: ctx.userId }, request, "category subject status priority createdAt", (x: any) => ({ id: String(x._id), category: x.category, subject: x.subject, status: x.status, createdAt: isoOrNull(x.createdAt) })), ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "support-create", limit: 5 } });
  const body = await parseBody(request, schema);
  const ticket = await SupportTicket.create({ requesterId: ctx.userId, category: body.category, subject: body.subject, status: "open", priority: "normal" });
  if (body.message) await SupportMessage.create({ ticketId: ticket._id, authorType: "user", authorId: ctx.userId, visibility: "public", body: body.message });
  return success({ id: String(ticket._id), status: "open" }, ctx.requestId);
});
