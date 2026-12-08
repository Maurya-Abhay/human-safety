import "server-only";
import Razorpay from "razorpay";
import { env } from "@/lib/env";
import { Payment, Refund } from "@/server/db/models";
import { AdminError, type ActionCtx } from "@/server/admin/engine";

type ProviderError = { statusCode?: number; error?: { description?: string } };

/**
 * Process a user-requested refund through Razorpay.
 * The request is claimed atomically (requested -> pending) so a double click or retry can never
 * create two provider refunds. Payment/entitlement state is finalised by the verified webhook.
 */
export async function processRefund(ctx: ActionCtx) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AdminError(503, "PAYMENT_NOT_CONFIGURED", "Razorpay is not configured, so refunds cannot be processed.");
  }
  const requestedAmount = typeof ctx.input.amountPaise === "number" ? ctx.input.amountPaise : null;

  const claimed = await Refund.findOneAndUpdate(
    { _id: ctx.id, state: "requested" },
    { $set: { state: "pending", reviewedBy: ctx.staffId, reviewedAt: new Date(), reviewNote: ctx.reason } },
    { new: true },
  );
  if (!claimed) throw new AdminError(409, "INVALID_STATE", "This refund is no longer awaiting review.");

  const release = (state: "requested" | "failed") =>
    Refund.updateOne({ _id: claimed._id, state: "pending" }, { $set: { state } });

  const payment = await Payment.findById(claimed.paymentId).select("razorpayPaymentId amountPaise status").lean();
  if (!payment || payment.status === "refunded") {
    await release("failed");
    throw new AdminError(409, "PAYMENT_NOT_REFUNDABLE", "The payment is missing or already fully refunded.");
  }

  const amount = requestedAmount ?? claimed.amountPaise;
  const alreadyRefunded = (await Refund.find({ paymentId: claimed.paymentId, _id: { $ne: claimed._id }, state: { $in: ["pending", "processed"] } }).select("amountPaise").lean())
    .reduce((sum, item) => sum + item.amountPaise, 0);
  if (amount > claimed.amountPaise || amount + alreadyRefunded > payment.amountPaise) {
    await release("requested");
    throw new AdminError(422, "REFUND_AMOUNT_INVALID", "The refund amount exceeds the requested or refundable amount.");
  }

  try {
    const client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
    const provider = await client.payments.refund(payment.razorpayPaymentId, {
      amount,
      receipt: `refund_${String(claimed._id)}`,
      notes: { refundId: String(claimed._id) },
    });
    const state = provider.status === "processed" ? "processed" : "pending";
    await Refund.updateOne(
      { _id: claimed._id, state: "pending" },
      { $set: { razorpayRefundId: provider.id, amountPaise: amount, ...(state === "processed" ? { state } : {}) } },
    );
    const current = await Refund.findById(claimed._id).select("state").lean();
    if (!current) throw new AdminError(500, "REFUND_STATE_MISSING", "The refund record disappeared after provider processing.");
    return { state: current.state, providerRefundId: provider.id };
  } catch (error) {
    const status = (error as ProviderError).statusCode;
    if (status && status >= 400 && status < 500) {
      await release("requested"); // provider definitively rejected: safe to retry
      throw new AdminError(502, "PROVIDER_REJECTED", (error as ProviderError).error?.description ?? "Razorpay rejected the refund.");
    }
    // Outcome unknown (timeout/5xx): stay "pending"; the webhook or reconciliation job settles it.
    throw new AdminError(502, "PROVIDER_UNCERTAIN", "Razorpay did not confirm the refund. It stays pending until the provider webhook or reconciliation settles it.");
  }
}
