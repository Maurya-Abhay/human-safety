import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { SupportMessage, SupportTicket } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Ticket and its customer-visible messages. Internal staff notes are never returned. */
export const GET = route<{ ticketId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const ticket = await SupportTicket.findOne({ _id: objectId((await params).ticketId, "Ticket"), requesterId: ctx.userId }).lean() as any;
  if (!ticket) throw new HttpError(404, "NOT_FOUND", "Ticket not found.");
  const messages = await SupportMessage.find({ ticketId: ticket._id, visibility: "public" }).sort({ createdAt: 1 }).limit(200).lean() as any[];
  return success({
    id: String(ticket._id), category: ticket.category, subject: ticket.subject, status: ticket.status, createdAt: ticket.createdAt.toISOString(),
    messages: messages.map((m) => ({ id: String(m._id), from: m.authorType === "staff" ? "support" : "you", body: m.body, at: m.createdAt.toISOString() })),
  }, ctx.requestId);
});
