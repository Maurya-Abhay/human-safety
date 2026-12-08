import { NextRequest } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import { connectDb } from "@/server/db/mongoose";
import { Payment, Refund } from "@/server/db/models";
import { getSession, USER_COOKIE } from "@/server/auth/session";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({ paymentId: z.string().regex(/^[a-f\d]{24}$/i).refine((value) => mongoose.isValidObjectId(value)), reason: z.string().trim().min(5).max(500) });

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(USER_COOKIE);
  if (!auth || auth.session.accountType !== "user") return failure("UNAUTHENTICATED", "Authentication required.", 401);
  const limited = await enforceRateLimit(rateLimitKey("refund-request", String(auth.account._id)), 3);
  if (!limited.success) return failure("RATE_LIMITED", "Too many refund requests. Try again later.", 429);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "A valid payment and reason are required.", 422);
  await connectDb();
  const payment = await Payment.findOne({ _id: parsed.data.paymentId, userId: auth.account._id, status: "captured" }).lean();
  if (!payment) return failure("NOT_FOUND", "Eligible payment not found.", 404);
  const existing = await Refund.findOne({ paymentId: payment._id, state: { $in: ["requested", "pending"] } }).lean();
  if (existing) return success({ id: existing._id, state: existing.state, repeated: true });
  try {
    const refund = await Refund.create({ paymentId: payment._id, amountPaise: payment.amountPaise, reason: parsed.data.reason, state: "requested", actorId: auth.account._id });
    return success({ id: refund.id, state: "requested" });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    const active = await Refund.findOne({ paymentId: payment._id, state: { $in: ["requested", "pending"] } }).lean();
    if (!active) throw error;
    return success({ id: active._id, state: active.state, repeated: true });
  }
}
