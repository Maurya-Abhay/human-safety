import { NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { env } from "@/lib/env";
import { connectDb } from "@/server/db/mongoose";
import { NotificationDelivery, NotificationOutbox, EmergencyRecipient } from "@/server/db/models";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a); const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function validTwilioSignature(url: string, params: URLSearchParams, signature: string) {
  if (!env.TWILIO_AUTH_TOKEN) return false;
  let data = url;
  const keys = [...new Set([...params.keys()])].sort();
  for (const key of keys) {
    for (const value of params.getAll(key).sort()) data += key + value;
  }
  const expected = createHmac("sha1", env.TWILIO_AUTH_TOKEN).update(data, "utf8").digest("base64");
  return safeEqual(expected, signature);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "twilio" || env.SMS_PROVIDER !== "twilio" || !env.TWILIO_AUTH_TOKEN) {
    return failure("WEBHOOK_NOT_CONFIGURED", "This SMS webhook provider is not configured.", 503);
  }
  const signature = request.headers.get("x-twilio-signature") ?? "";
  const formText = await request.text();
  const form = new URLSearchParams(formText);
  if (!signature || !validTwilioSignature(request.url, form, signature)) {
    return failure("WEBHOOK_SIGNATURE_INVALID", "The Twilio webhook signature is invalid.", 401);
  }
  const parsed = z.object({ MessageSid: z.string().min(5), MessageStatus: z.enum(["queued", "accepted", "sending", "sent", "delivered", "failed", "undelivered", "canceled"]).optional(), ErrorCode: z.string().optional() }).safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Invalid Twilio delivery callback.", 422);
  const state = parsed.data.MessageStatus === "delivered" ? "provider-delivered"
    : ["failed", "undelivered", "canceled"].includes(parsed.data.MessageStatus ?? "") ? "failed" : "sent";
  await connectDb();
  const delivery = await NotificationDelivery.findOneAndUpdate(
    { providerId: parsed.data.MessageSid, provider: "twilio" },
    { $set: { state, errorCode: parsed.data.ErrorCode, lastAttemptAt: new Date() } },
    { new: true },
  );
  if (delivery) {
    await NotificationOutbox.updateOne({ _id: delivery.outboxId }, { $set: { state } });
    await EmergencyRecipient.updateMany({ outboxId: delivery.outboxId }, { $set: { state } });
  }
  return success({ received: true, matched: Boolean(delivery), state });
}
