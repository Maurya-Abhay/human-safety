import { entitlementsFor } from "@/server/entitlements";
import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { AiConversation, AiMessage } from "@/server/db/models";
import { getSession, USER_COOKIE } from "@/server/auth/session";
import { env } from "@/lib/env";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, validateOrigin } from "@/server/security/request";
import { hasUrgentSafetyCue, URGENT_SAFETY_RESPONSE } from "@/server/ai/safety";

const requestSchema = z.object({ message: z.string().trim().min(1).max(5000) });
const SAFETY_INSTRUCTIONS = [
  "You are the HumanSafety informational safety assistant.",
  "Be calm, clear, concise and age-appropriate. Do not request unnecessary personal information.",
  "You are not an emergency dispatcher, police service, doctor, therapist or legal professional.",
  "For immediate danger, tell the user to contact the appropriate local emergency service immediately; do not imply HumanSafety has dispatched help.",
  "Do not claim that a notification was sent, delivered or acknowledged unless the application explicitly provides that verified status.",
  "Do not diagnose medical conditions or give instructions that could enable violence, evasion, weapons use or other dangerous activity.",
  "Do not ask users to share passwords, OTPs, exact home addresses, identity numbers or precise live location.",
  "If the user describes an urgent or potentially dangerous situation, prioritize immediate safety and trusted adult/emergency-service support where appropriate.",
].join(" ");

function redactPotentialIdentifiers(value: string) {
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redacted]")
    .replace(/(?<!\w)(?:\+?\d[\d().\s-]{7,}\d)(?!\w)/g, "[phone number redacted]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[IP address redacted]");
}

function extractOutputText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const data = payload as { output_text?: unknown; output?: unknown };
  if (typeof data.output_text === "string") return data.output_text.trim();
  if (!Array.isArray(data.output)) return "";
  const parts: string[] = [];
  for (const item of data.output) {
    if (!item || typeof item !== "object") continue;
    const content = (item as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block && typeof block === "object" && typeof (block as { text?: unknown }).text === "string") {
        parts.push((block as { text: string }).text);
      }
    }
  }
  return parts.join("\n").trim();
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ conversationId: string }> },
) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(USER_COOKIE);
  if (!auth || auth.session.accountType !== "user") return failure("UNAUTHENTICATED", "Authentication required.", 401);
  const limited = await enforceRateLimit(`ai-message:${String(auth.account._id)}`, 10);
  if (!limited.success) return failure("RATE_LIMITED", "Too many assistant requests. Try again later.", 429);
  // Daily ceiling: each message can cost money at the provider, so a burst limit alone is not enough.
  const daily = await enforceRateLimit(`ai-message-day:${String(auth.account._id)}`, entitlementsFor(auth.account as { vipActive?: boolean }).aiMessagesPerDay, 24 * 60 * 60);
  if (!daily.success) return failure("RATE_LIMITED", "You have reached today's limit for the safety assistant. Please try again tomorrow.", 429);
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter a message of up to 5,000 characters.", 422);

  await connectDb();
  const { conversationId } = await params;
  if (!/^[a-f0-9]{24}$/i.test(conversationId)) return failure("NOT_FOUND", "Conversation not found.", 404);
  const conversation = await AiConversation.findOne({ _id: conversationId, ownerId: auth.account._id, state: "active" }).lean();
  if (!conversation) return failure("NOT_FOUND", "Conversation not found.", 404);

  const userMessage = redactPotentialIdentifiers(parsed.data.message);
  if (hasUrgentSafetyCue(parsed.data.message)) {
    await AiMessage.create({ conversationId: conversation._id, role: "user", redactedContent: userMessage, safetyCode: "urgent-safe-response" });
    await AiMessage.create({
      conversationId: conversation._id,
      role: "assistant",
      redactedContent: URGENT_SAFETY_RESPONSE,
      safetyCode: "urgent-safe-response",
    });
    return success({
      reply: URGENT_SAFETY_RESPONSE,
      safetyNotice: "Informational guidance only. HumanSafety is not emergency dispatch, medical diagnosis or professional advice.",
    });
  }
  if (env.AI_PROVIDER !== "openai" || !env.AI_API_KEY) {
    return failure("AI_PROVIDER_UNAVAILABLE", "The safety assistant is not configured. Use the safety guide or contact the appropriate local emergency service for immediate assistance.", 503);
  }
  await AiMessage.create({ conversationId: conversation._id, role: "user", redactedContent: userMessage, safetyCode: "standard" });
  const history = await AiMessage.find({ conversationId: conversation._id, role: { $in: ["user", "assistant"] } })
    .sort({ createdAt: -1 }).limit(12).lean();
  const input = history.reverse().map((item) => ({
    role: item.role === "assistant" ? "assistant" : "user",
    content: item.redactedContent,
  }));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.AI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.AI_MODEL || "gpt-4.1-mini",
        instructions: SAFETY_INSTRUCTIONS,
        input,
        max_output_tokens: 700,
        store: false,
      }),
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      console.error("AI provider request failed", { status: response.status });
      return failure("AI_PROVIDER_ERROR", "The safety assistant is temporarily unavailable. Please use the safety guide or another appropriate source of help.", 503);
    }
    const reply = extractOutputText(payload);
    if (!reply) return failure("AI_EMPTY_RESPONSE", "The safety assistant did not return a response. Please try again.", 503);
    await AiMessage.create({ conversationId: conversation._id, role: "assistant", redactedContent: reply.slice(0, 20000), safetyCode: "informational", providerUsage: (payload as { usage?: unknown } | null)?.usage ?? {} });
    await AiConversation.updateOne({ _id: conversation._id }, { $set: { provider: "openai" } });
    return success({ reply, safetyNotice: "Informational guidance only. HumanSafety is not emergency dispatch, medical diagnosis or professional advice." });
  } catch (error) {
    console.error("AI provider request error", error instanceof Error ? error.name : "unknown");
    return failure("AI_PROVIDER_UNAVAILABLE", "The safety assistant is temporarily unavailable. Please try again later.", 503);
  } finally {
    clearTimeout(timeout);
  }
}
