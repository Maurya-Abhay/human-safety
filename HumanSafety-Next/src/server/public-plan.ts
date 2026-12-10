import { logServerError } from "@/lib/diagnostics";
import "server-only";
import { connectDb } from "@/server/db/mongoose";
import { SubscriptionPlan } from "@/server/db/models";

export type PublicPlan = { name: string; amountPaise: number; currency: string; billingInterval: string; benefits: string[] };

/** The plan staff have opened for checkout, or null. Nothing about price is hard-coded. */
export async function getPublicPlan(): Promise<PublicPlan | null> {
  try {
    await connectDb();
    const plan = await SubscriptionPlan.findOne({
      active: true,
      amountPaise: { $gt: 0 },
      benefits: { $elemMatch: { $type: "string", $ne: "" } },
      $or: [
        { billingInterval: "one-time" },
        {
          billingInterval: { $in: ["day", "week", "month", "year"] },
          razorpayPlanId: { $type: "string", $ne: "" },
          subscriptionCycles: { $gte: 1, $lte: 120 },
        },
      ],
    }).sort({ createdAt: -1 }).select("name amountPaise currency billingInterval benefits").lean() as PublicPlan | null;
    return plan ? { name: plan.name, amountPaise: plan.amountPaise, currency: plan.currency, billingInterval: plan.billingInterval, benefits: plan.benefits ?? [] } : null;
  } catch (error) {
    // Database unavailable: show the "not announced" state instead of failing the public page, but never silently.
    logServerError("db.public-plan", error);
    return null;
  }
}
