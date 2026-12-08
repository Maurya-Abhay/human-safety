import type { NextRequest } from "next/server";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { success } from "@/lib/http";
import { AdminError, writeAudit } from "@/server/admin/engine";
import { adminContext, adminFailure } from "@/server/admin/route";
import { SupportMessage, SupportTicket } from "@/server/db/models";
import { notifyUser } from "@/server/notifications/notify";

const schema = z.object({ body: z.string().trim().min(1).max(5000), visibility: z.enum(["public", "internal"]) });

export async function POST(request: NextRequest, { params }: { params: Promise<{ ticketId: string }> }) {
  try {
    const ctx = await adminContext(request);
    if (!ctx.granted.has("support.write")) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    const { ticketId } = await params;
    if (!isValidObjectId(ticketId)) throw new AdminError(404, "NOT_FOUND", "Ticket not found.");
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AdminError(422, "VALIDATION_ERROR", "A message of up to 5000 characters is required.");
    const ticket = await SupportTicket.findById(ticketId).select("status requesterId").lean() as { status: string; requesterId?: unknown } | null;
    if (!ticket) throw new AdminError(404, "NOT_FOUND", "Ticket not found.");
    if (ticket.status === "closed") throw new AdminError(409, "INVALID_STATE", "Reopen the ticket before replying.");
    const message = await SupportMessage.create({ ticketId, authorType: "staff", authorId: ctx.staffId, ...parsed.data });
    if (parsed.data.visibility === "public" && ticket.requesterId) await notifyUser(String(ticket.requesterId), { type: "support.reply", title: "New reply from support", body: "Support replied to your ticket.", data: { ticketId }, pushBody: "Support replied to your ticket." });
    await writeAudit(ctx, { action: `support-ticket.${parsed.data.visibility === "internal" ? "note-added" : "reply-sent"}`, resourceType: "support-ticket", resourceId: ticketId });
    return success({ id: String(message._id) }, ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}
