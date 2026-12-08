import { NextRequest } from "next/server";
import { z } from "zod";
import Razorpay from "razorpay";
import { connectDb } from "@/server/db/mongoose";
import { PaymentOrder, SubscriptionPlan } from "@/server/db/models";
import { getSession, USER_COOKIE } from "@/server/auth/session";
import { env } from "@/lib/env";
import { success, failure } from "@/lib/http";
import { validateOrigin, enforceRateLimit, rateLimitKey } from "@/server/security/request";
import mongoose from "mongoose";

const schema = z.object({ planId: z.string().min(1).max(100) });

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(USER_COOKIE);
  if (!auth || auth.session.accountType !== "user") return failure("UNAUTHENTICATED", "Authentication required.", 401);
  const limited = await enforceRateLimit(rateLimitKey("billing-orders", String(auth.account._id)), 8);
  if (!limited.success) return failure("RATE_LIMITED", "Too many payment requests. Try again later.", 429);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !mongoose.isValidObjectId(parsed.success ? parsed.data.planId : "")) return failure("VALIDATION_ERROR", "A valid plan is required.", 422);
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return failure("PAYMENT_NOT_CONFIGURED", "Razorpay is not configured.", 503);

  await connectDb();
  const plan = await SubscriptionPlan.findOne({ _id: parsed.data.planId, active: true }).lean();
  if (!plan || plan.amountPaise <= 0 || !plan.currency || plan.billingInterval === "pending") {
    return failure("PLAN_UNAVAILABLE", "This plan is not currently available for purchase.", 409);
  }
  if (plan.billingInterval !== "one-time") {
    return failure("SUBSCRIPTION_CHECKOUT_UNAVAILABLE", "Recurring subscription checkout is not enabled for this plan yet.", 503);
  }

  const client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  const receipt = `hs_${String(auth.account._id).slice(-10)}_${Date.now()}`;
  const providerOrder = await client.orders.create({ amount: plan.amountPaise, currency: plan.currency, receipt, payment_capture: true });
  const order = await PaymentOrder.create({ userId: auth.account._id, planId: plan._id, razorpayOrderId: providerOrder.id, amountPaise: plan.amountPaise, currency: plan.currency, receipt: providerOrder.receipt, status: "created" });
  return success({ keyId: env.RAZORPAY_KEY_ID, orderId: providerOrder.id, amount: plan.amountPaise, currency: plan.currency, internalPaymentId: order.id, plan: { id: plan._id, name: plan.name } });
}
