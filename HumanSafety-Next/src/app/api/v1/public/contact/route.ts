import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { ContactSubmission } from "@/server/db/models";
import { success, failure } from "@/lib/http";
import { validateOrigin, enforceRateLimit, rateLimitKey } from "@/server/security/request";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  emailOrPhone: z.string().trim().min(5).max(200),
  subject: z.string().trim().min(2).max(150),
  message: z.string().trim().min(10).max(5000),
  consent: z.literal(true),
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limited = await enforceRateLimit(rateLimitKey("contact", ip), 5);
  if (!limited.success) return failure("RATE_LIMITED", "Too many requests.", 429);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The request could not be processed.", 422, parsed.error.issues);
  await connectDb();
  const record = await ContactSubmission.create(parsed.data);
  return success({ id: record.id, status: "received" }, undefined);
}
