import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AiConversation, AiMessage } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route<{ conversationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const conversation = await AiConversation.findOne({ _id: objectId((await params).conversationId, "Conversation"), ownerId: ctx.userId, state: "active" }).lean() as any;
  if (!conversation) throw new HttpError(404, "NOT_FOUND", "Conversation not found.");
  const messages = await AiMessage.find({ conversationId: conversation._id, role: { $ne: "system" } }).sort({ createdAt: 1 }).limit(500).lean() as any[];
  return success({ id: String(conversation._id), title: conversation.title ?? null, messages: messages.map((m) => ({ id: String(m._id), role: m.role, content: m.redactedContent, safetyCode: m.safetyCode })) }, ctx.requestId);
});

/** Deletes the conversation and every message in it. */
export const DELETE = route<{ conversationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const item = await AiConversation.findOneAndUpdate({ _id: objectId((await params).conversationId, "Conversation"), ownerId: ctx.userId, state: "active" }, { $set: { state: "deleted" } });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Conversation not found.");
  await AiMessage.deleteMany({ conversationId: item._id });
  return success({ deleted: true }, ctx.requestId);
});
