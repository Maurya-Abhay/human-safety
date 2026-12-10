import { logServerError } from "@/lib/diagnostics";
import { connectDb } from "@/server/db/mongoose";
import { SubscriptionPlan } from "@/server/db/models";
import { success, failure } from "@/lib/http";

export async function GET() {
  try {
    await connectDb();
    const plans = await SubscriptionPlan.find({ active: true }).select("name amountPaise currency billingInterval subscriptionCycles benefits razorpayPlanId").sort({ amountPaise: 1 }).lean();
    return success({
      items: [
        { id: "free", name: "Free", amountPaise: 0, currency: "INR", billingInterval: "not-applicable", benefits: ["Essential safety tools as published"], available: true },
        ...plans.map((plan) => ({ id: plan._id, name: plan.name, amountPaise: plan.amountPaise, currency: plan.currency, billingInterval: plan.billingInterval, benefits: plan.benefits, available: plan.billingInterval === "one-time" || Boolean(plan.razorpayPlanId && plan.subscriptionCycles) })),
      ],
      vipPricingConfigured: plans.some((plan) => plan.name.toLowerCase().includes("vip") && plan.active && plan.billingInterval !== "pending"),
    });
  } catch (error) {
    logServerError("db.public-pricing", error);
    return failure("PLANS_UNAVAILABLE", "Pricing information is temporarily unavailable.", 503);
  }
}
