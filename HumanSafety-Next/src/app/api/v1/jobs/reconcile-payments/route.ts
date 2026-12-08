import { runJob } from "@/server/jobs";
import { notifyUser } from "@/server/notifications/notify";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import Razorpay from "razorpay";
import { connectDb } from "@/server/db/mongoose";
import { PaymentOrder, JobRun, Payment, User } from "@/server/db/models";
import { env } from "@/lib/env";
import { success, failure } from "@/lib/http";

async function handler(request: NextRequest) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return failure("PAYMENT_NOT_CONFIGURED", "Razorpay is not configured.", 503);
  await connectDb();
  const runKey = request.headers.get("x-job-run-key") ?? randomUUID();
  if (await JobRun.findOne({ runKey }).lean()) return success({ deduplicated: true });
  const run = await JobRun.create({ jobKey: "reconcile-payments", runKey, state: "started" });
  const client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  // Only recent orders: an order still unpaid after a week is abandoned.
  const pending = await PaymentOrder.find({ status: "created", createdAt: { $gt: new Date(Date.now() - 7 * 86_400_000) } }).limit(100).lean();
  let reconciled = 0;
  let mismatched = 0;
  let entitlementsGranted = 0;
  for (const order of pending) {
    const provider = await client.orders.fetch(order.razorpayOrderId);
    if (provider.status !== "paid") continue;
    if (Number(provider.amount_paid) !== order.amountPaise || String(provider.currency) !== order.currency) {
      mismatched++;
      continue;
    }
    // Razorpay's API is the source of truth. This recovers customers who paid but whose browser closed before
    // verification and whose webhook never arrived: only a captured payment of the exact amount grants VIP.
    const list = await client.orders.fetchPayments(order.razorpayOrderId);
    const captured = list.items.find((item: { status: string; amount: number | string; currency: string; id: string }) => item.status === "captured" && Number(item.amount) === order.amountPaise && String(item.currency) === order.currency);
    if (!captured) continue;
    await Payment.updateOne(
      { razorpayPaymentId: captured.id },
      { $set: { orderId: order._id, userId: order.userId, amountPaise: order.amountPaise, currency: order.currency, status: "captured" } },
      { upsert: true, runValidators: true },
    );
    const flipped = await PaymentOrder.updateOne({ _id: order._id, status: "created" }, { $set: { status: "paid" } });
    if (flipped.modifiedCount !== 1) continue;
    reconciled++;
    const granted = await User.updateOne({ _id: order.userId, status: "active" }, { $set: { vipActive: true } });
    if (granted.modifiedCount === 1) {
      entitlementsGranted++;
      await notifyUser(String(order.userId), { type: "billing.vip_active", title: "Your VIP purchase is confirmed", body: "Your payment was received and VIP is now active.", pushBody: "Your VIP purchase is confirmed." });
    }
  }
  await JobRun.updateOne({ _id: run._id }, { $set: { state: "succeeded", completedAt: new Date(), resultSummary: { reconciled, mismatched, entitlementsGranted } } });
  return success({ reconciled, mismatched, entitlementsGranted });
}

// Vercel Pro allows up to 300s; the outbox and escalation jobs stop themselves well inside this budget.
export const maxDuration = 60;

export const GET = (request: NextRequest) => runJob("reconcile-payments", request, () => handler(request));
export const POST = GET;
