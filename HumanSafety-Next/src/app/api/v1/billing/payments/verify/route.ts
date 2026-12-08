import { NextRequest } from "next/server";
import { z } from "zod";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { connectDb } from "@/server/db/mongoose";
import { PaymentOrder, Payment, User } from "@/server/db/models";
import { getSession, USER_COOKIE } from "@/server/auth/session";
import { env } from "@/lib/env";
import { success, failure } from "@/lib/http";
import { validateOrigin, enforceRateLimit, rateLimitKey } from "@/server/security/request";

const schema = z.object({ razorpay_order_id: z.string().min(1), razorpay_payment_id: z.string().min(1), razorpay_signature: z.string().min(1) });

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(USER_COOKIE);
  if (!auth || auth.session.accountType !== "user") return failure("UNAUTHENTICATED", "Authentication required.", 401);
  const limited = await enforceRateLimit(rateLimitKey("payment-verify", String(auth.account._id)), 10);
  if (!limited.success) return failure("RATE_LIMITED", "Too many payment verification attempts.", 429);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The request could not be processed.", 422);
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return failure("PAYMENT_NOT_CONFIGURED", "Razorpay is not configured.", 503);
  await connectDb();
  const order = await PaymentOrder.findOne({ razorpayOrderId: parsed.data.razorpay_order_id, userId: auth.account._id }).lean();
  if (!order) return failure("PAYMENT_ORDER_NOT_FOUND", "The payment order could not be found.", 404);
  const expected = createHmac("sha256", env.RAZORPAY_KEY_SECRET).update(`${order.razorpayOrderId}|${parsed.data.razorpay_payment_id}`).digest("hex");
  const actual = Buffer.from(parsed.data.razorpay_signature, "utf8");
  const want = Buffer.from(expected, "utf8");
  if (actual.length !== want.length || !timingSafeEqual(actual, want)) return failure("PAYMENT_SIGNATURE_INVALID", "The payment signature is invalid.", 400);

  const client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  const providerPayment = await client.payments.fetch(parsed.data.razorpay_payment_id);
  if (providerPayment.order_id !== order.razorpayOrderId || Number(providerPayment.amount) !== order.amountPaise || String(providerPayment.currency) !== order.currency) {
    return failure("PAYMENT_DETAILS_MISMATCH", "The provider payment does not match the stored order.", 409);
  }
  if (providerPayment.status !== "captured") return success({ status: "signature-valid", entitlement: "not-activated", providerStatus: providerPayment.status });
  const existingPayment = await Payment.findOne({ razorpayPaymentId: parsed.data.razorpay_payment_id }).lean();
  if (existingPayment && (
    String(existingPayment.orderId) !== String(order._id)
    || String(existingPayment.userId) !== String(auth.account._id)
    || existingPayment.status === "refunded"
  )) {
    return failure("PAYMENT_ALREADY_RECORDED", "This provider payment is already associated with a different or refunded payment.", 409);
  }
  const repeated = order.status === "paid" && existingPayment?.status === "captured";

  if (existingPayment?.status !== "captured") {
    try {
      await Payment.updateOne(
        { razorpayPaymentId: parsed.data.razorpay_payment_id, orderId: order._id, userId: auth.account._id },
        { $set: { orderId: order._id, userId: auth.account._id, razorpaySignature: parsed.data.razorpay_signature, amountPaise: order.amountPaise, currency: order.currency, status: "captured" }, $setOnInsert: { razorpayPaymentId: parsed.data.razorpay_payment_id } },
        { upsert: true, runValidators: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const concurrentPayment = await Payment.findOne({
        razorpayPaymentId: parsed.data.razorpay_payment_id,
        orderId: order._id,
        userId: auth.account._id,
        status: "captured",
      }).lean();
      if (!concurrentPayment) throw error;
    }
  }
  await PaymentOrder.updateOne({ _id: order._id }, { $set: { status: "paid" } });
  const entitlement = await User.updateOne({ _id: auth.account._id, status: "active" }, { $set: { vipActive: true } });
  if (entitlement.matchedCount !== 1) return failure("ACCOUNT_NOT_ACTIVE", "The payment was verified, but the account is no longer active.", 409);
  return success({ status: "verified", entitlement: "active", providerStatus: "captured", ...(repeated ? { repeated: true } : {}) });
}
