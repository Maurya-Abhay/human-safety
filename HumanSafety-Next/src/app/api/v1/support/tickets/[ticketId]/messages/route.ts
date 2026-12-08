import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { SupportMessage, SupportTicket } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";

/** Customer reply. A resolved ticket reopens; a closed ticket needs a new ticket. */
export const POST = route<{ ticketId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "support-reply", limit: 10 } });
  const { body } = await parseBody(request, z.object({ body: z.string().trim().min(1).max(5000) }));
  const ticket = await SupportTicket.findOne({ _id: objectId((await params).ticketId, "Ticket"), requesterId: ctx.userId }).select("status").lean() as { status: string } | null;
  if (!ticket) throw new HttpError(404, "NOT_FOUND", "Ticket not found.");
  if (ticket.status === "closed") throw new HttpError(409, "INVALID_STATE", "This ticket is closed. Please open a new one.");
  const message = await SupportMessage.create({ ticketId: (await params).ticketId, authorType: "user", authorId: ctx.userId, visibility: "public", body });
  if (ticket.status === "resolved") await SupportTicket.updateOne({ _id: (await params).ticketId, status: "resolved" }, { $set: { status: "open" }, $unset: { closedAt: "" } });
  return success({ id: String(message._id) }, ctx.requestId);
});
