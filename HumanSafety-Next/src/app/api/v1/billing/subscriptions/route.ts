import { NextRequest } from "next/server";
import { z } from "zod";
import Razorpay from "razorpay";
import mongoose from "mongoose";
import { connectDb } from "@/server/db/mongoose";
import { SubscriptionPlan, Subscription } from "@/server/db/models";
import { env } from "@/lib/env";
import { success, failure } from "@/lib/http";
import { userContext } from "@/server/mobile/context";

export async function GET(request: NextRequest) {
  const ctx = await userContext(request);
  await connectDb();
  const items = await Subscription.find({ userId: ctx.userId }).sort({ createdAt: -1 }).lean();
  return success({ items: items.map((item) => ({ id: item._id, status: item.status, currentPeriodStart: item.currentPeriodStart, currentPeriodEnd: item.currentPeriodEnd })) });
}

export async function POST(request: NextRequest) {
  const ctx = await userContext(request, { rate: { key: "billing-subscriptions", limit: 5 } });
  const parsed = z.object({ planId: z.string().refine((value) => mongoose.isValidObjectId(value)) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "A valid plan is required.", 422);
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return failure("PAYMENT_NOT_CONFIGURED", "Razorpay subscriptions are not configured.", 503);

  await connectDb();
  const plan = await SubscriptionPlan.findOne({ _id: parsed.data.planId, active: true }).lean();
  if (!plan?.razorpayPlanId || !Number.isInteger(plan.subscriptionCycles) || (plan.subscriptionCycles ?? 0) < 1 || (plan.subscriptionCycles ?? 0) > 120) {
    return failure("SUBSCRIPTION_NOT_AVAILABLE", "This subscription plan is not fully configured for checkout.", 409);
  }
  const existing = await Subscription.findOne({ userId: ctx.userId, planId: plan._id, status: { $in: ["created", "authenticated", "active", "pending"] } }).lean();
  if (existing) return failure("SUBSCRIPTION_EXISTS", "An active or pending subscription already exists for this plan.", 409);

  const client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  const provider = await client.subscriptions.create({ plan_id: plan.razorpayPlanId, total_count: plan.subscriptionCycles, customer_notify: true });
  const subscription = await Subscription.create({ userId: ctx.userId, planId: plan._id, razorpaySubscriptionId: provider.id, status: "created" });
  return success({ keyId: env.RAZORPAY_KEY_ID, checkoutUrl: (provider as { short_url?: string }).short_url ?? null, subscriptionId: provider.id, internalSubscriptionId: subscription.id, plan: { id: plan._id, name: plan.name, amountPaise: plan.amountPaise, currency: plan.currency, billingInterval: plan.billingInterval } });
}
