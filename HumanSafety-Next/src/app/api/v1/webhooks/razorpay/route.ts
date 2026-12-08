import { NextRequest } from "next/server";
import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { connectDb } from "@/server/db/mongoose";
import { PaymentWebhookEvent, Payment, PaymentOrder, User, Subscription, Refund } from "@/server/db/models";
import { env } from "@/lib/env";
import { success, failure } from "@/lib/http";

type WebhookPayload = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; status?: string; amount?: number; currency?: string } };
    subscription?: { entity?: { id?: string; status?: string; current_start?: number; current_end?: number } };
    refund?: { entity?: { id?: string; payment_id?: string; status?: string; amount?: number } };
  };
};

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!env.RAZORPAY_WEBHOOK_SECRET) return failure("WEBHOOK_NOT_CONFIGURED", "Razorpay webhook verification is not configured.", 503);
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const expected = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest("hex");
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return failure("WEBHOOK_SIGNATURE_INVALID", "The webhook signature is invalid.", 400);

  let payload: WebhookPayload;
  try { payload = JSON.parse(raw) as WebhookPayload; } catch { return failure("VALIDATION_ERROR", "Invalid webhook payload.", 400); }
  const eventId = request.headers.get("x-razorpay-event-id") ?? `${payload.event}:${createHash("sha256").update(raw).digest("hex")}`;
  await connectDb();
  const existing = await PaymentWebhookEvent.findOne({ providerEventId: eventId }).lean();
  if (existing?.processed) return success({ deduplicated: true });

  let event;
  try {
    event = await PaymentWebhookEvent.findOneAndUpdate(
      { providerEventId: eventId },
      { $set: { providerEventId: eventId, eventType: payload.event ?? "unknown", signatureValid: true, processed: false, payloadHash: createHash("sha256").update(raw).digest("hex") } },
      { upsert: true, new: true, runValidators: true },
    );
  } catch {
    return success({ deduplicated: true });
  }

  const payment = payload.payload?.payment?.entity;
  if (payload.event === "payment.captured" && payment?.id && payment.order_id) {
    const order = await PaymentOrder.findOne({ razorpayOrderId: payment.order_id });
    if (order && Number(payment.amount) === order.amountPaise && String(payment.currency) === order.currency) {
      await Payment.updateOne(
        { razorpayPaymentId: payment.id },
        { $set: { orderId: order._id, userId: order.userId, amountPaise: order.amountPaise, currency: order.currency, status: "captured" }, $setOnInsert: { razorpayPaymentId: payment.id } },
        { upsert: true, runValidators: true },
      );
      await PaymentOrder.updateOne({ _id: order._id, status: { $ne: "paid" } }, { $set: { status: "paid" } });
      await User.updateOne({ _id: order.userId }, { $set: { vipActive: true } });
    }
  }
  if (payload.event === "payment.failed" && payment?.order_id) {
    await PaymentOrder.updateOne({ razorpayOrderId: payment.order_id }, { $set: { status: "failed" } });
  }

  const subscription = payload.payload?.subscription?.entity;
  if (subscription?.id) {
    const mappedStatus =
      subscription.status === "active" ? "active" :
      subscription.status === "authenticated" ? "authenticated" :
      subscription.status === "halted" ? "halted" :
      subscription.status === "cancelled" ? "cancelled" :
      subscription.status === "completed" ? "completed" :
      subscription.status === "expired" ? "expired" : "pending";
    const update: Record<string, unknown> = { status: mappedStatus };
    if (subscription.current_start) update.currentPeriodStart = new Date(subscription.current_start * 1000);
    if (subscription.current_end) update.currentPeriodEnd = new Date(subscription.current_end * 1000);
    if (mappedStatus === "cancelled") update.cancelledAt = new Date();
    const existingSubscription = await Subscription.findOneAndUpdate(
      { razorpaySubscriptionId: subscription.id },
      { $set: update },
      { new: true },
    ).lean();
    if (existingSubscription) {
      const activeSubscription = await Subscription.exists({
        userId: existingSubscription.userId,
        status: "active",
        $or: [{ currentPeriodEnd: null }, { currentPeriodEnd: { $gt: new Date() } }],
      });
      const refundablePayments = await Payment.find({ userId: existingSubscription.userId, status: "captured" }).select("_id amountPaise").lean();
      let hasPaidEntitlement = false;
      for (const paid of refundablePayments) {
        const processedRefunds = await Refund.find({ paymentId: paid._id, state: "processed" }).select("amountPaise").lean();
        const refunded = processedRefunds.reduce((sum, item) => sum + item.amountPaise, 0);
        if (refunded < paid.amountPaise) { hasPaidEntitlement = true; break; }
      }
      await User.updateOne({ _id: existingSubscription.userId }, { $set: { vipActive: Boolean(activeSubscription || hasPaidEntitlement) } });
    }
  }

  const refund = payload.payload?.refund?.entity;
  if (refund?.id && refund.payment_id) {
    const paymentRecord = await Payment.findOne({ razorpayPaymentId: refund.payment_id });
    if (paymentRecord) {
      const refundState = refund.status === "processed" ? "processed" : refund.status === "failed" ? "failed" : "pending";
      await Refund.updateOne(
        { paymentId: paymentRecord._id, razorpayRefundId: refund.id },
        { $set: { amountPaise: refund.amount ?? 0, state: refundState }, $setOnInsert: { paymentId: paymentRecord._id, razorpayRefundId: refund.id } },
        { upsert: true },
      );
      const processedRefunds = await Refund.find({ paymentId: paymentRecord._id, state: "processed" }).select("amountPaise").lean();
      const totalRefunded = processedRefunds.reduce((sum, item) => sum + item.amountPaise, 0);
      if (totalRefunded >= paymentRecord.amountPaise) {
        await Payment.updateOne({ _id: paymentRecord._id }, { $set: { status: "refunded" } });
        const activeSubscription = await Subscription.exists({ userId: paymentRecord.userId, status: "active", $or: [{ currentPeriodEnd: null }, { currentPeriodEnd: { $gt: new Date() } }] });
        const otherPayments = await Payment.find({ userId: paymentRecord.userId, _id: { $ne: paymentRecord._id }, status: "captured" }).select("_id amountPaise").lean();
        let anotherPaidEntitlement = false;
        for (const other of otherPayments) {
          const refunds = await Refund.find({ paymentId: other._id, state: "processed" }).select("amountPaise").lean();
          if (refunds.reduce((sum, item) => sum + item.amountPaise, 0) < other.amountPaise) { anotherPaidEntitlement = true; break; }
        }
        await User.updateOne({ _id: paymentRecord.userId }, { $set: { vipActive: Boolean(activeSubscription || anotherPaidEntitlement) } });
      }
    }
  }

  await PaymentWebhookEvent.updateOne({ _id: event._id }, { $set: { processed: true } });
  return success({ received: true, processed: payload.event ?? "unknown" });
}
