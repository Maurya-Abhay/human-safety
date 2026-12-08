import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { env } from "@/lib/env";
import { AiConversation, AiMessage } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { isoOrNull, paginate, parseBody, route } from "@/server/mobile/http";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  return success(await paginate(AiConversation, { ownerId: ctx.userId, state: "active" }, request, "title state createdAt", (x: any) => ({ id: String(x._id), title: x.title ?? null, state: x.state, createdAt: isoOrNull(x.createdAt) })), ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "ai-conversation-create", limit: 10 } });
  const { title } = await parseBody(request, z.object({ title: z.string().trim().max(200).optional() }));
  if ((await AiConversation.countDocuments({ ownerId: ctx.userId, state: "active" })) >= 50) throw new HttpError(409, "TOO_MANY_CONVERSATIONS", "Delete an old conversation before starting a new one.");
  const item = await AiConversation.create({ ownerId: ctx.userId, title, state: "active", provider: env.AI_PROVIDER, retentionUntil: new Date(Date.now() + 30 * 86_400_000) });
  await AiMessage.create({ conversationId: item._id, role: "system", redactedContent: "Safety assistant guidance only; not emergency dispatch or medical diagnosis.", safetyCode: "standard" });
  return success({ id: String(item._id), state: "active" }, ctx.requestId);
});
