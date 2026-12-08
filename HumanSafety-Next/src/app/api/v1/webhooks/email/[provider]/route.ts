import { NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { env } from "@/lib/env";
import { connectDb } from "@/server/db/mongoose";
import { NotificationDelivery, NotificationOutbox, EmergencyRecipient } from "@/server/db/models";

function verifyResendSignature(raw: string, request: NextRequest) {
  const secret = env.RESEND_WEBHOOK_SECRET;
  const id = request.headers.get("svix-id");
  const timestamp = request.headers.get("svix-timestamp");
  const signatureHeader = request.headers.get("svix-signature");
  if (!secret || !id || !timestamp || !signatureHeader) return false;
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 5 * 60) return false;
  const encodedSecret = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  let key: Buffer;
  try { key = Buffer.from(encodedSecret, "base64"); } catch { return false; }
  if (!key.length) return false;
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${raw}`).digest("base64");
  return signatureHeader.split(" ").some((part) => {
    const [version, value] = part.split(",", 2);
    if (version !== "v1" || !value) return false;
    const a = Buffer.from(expected); const b = Buffer.from(value);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "resend" || env.EMAIL_PROVIDER !== "resend" || !env.RESEND_WEBHOOK_SECRET) {
    return failure("WEBHOOK_NOT_CONFIGURED", "This email webhook provider is not configured.", 503);
  }
  const raw = await request.text();
  if (!verifyResendSignature(raw, request)) return failure("WEBHOOK_SIGNATURE_INVALID", "The Resend webhook signature is invalid.", 401);
  let parsedBody: unknown;
  try { parsedBody = JSON.parse(raw); } catch { return failure("VALIDATION_ERROR", "Invalid Resend delivery callback.", 400); }
  const body = z.object({ type: z.string(), data: z.object({ email_id: z.string().min(1) }) }).safeParse(parsedBody);
  if (!body.success) return failure("VALIDATION_ERROR", "Invalid Resend delivery callback.", 422);
  const deliveryState = body.data.type === "email.delivered" ? "provider-delivered"
    : ["email.bounced", "email.failed", "email.complained"].includes(body.data.type) ? "bounced" : "sent";
  const outboxState = deliveryState === "bounced" ? "failed" : deliveryState;
  await connectDb();
  const delivery = await NotificationDelivery.findOneAndUpdate(
    { providerId: body.data.data.email_id, provider: "resend" },
    { $set: { state: deliveryState, lastAttemptAt: new Date() } },
    { new: true },
  );
  if (delivery) {
    await NotificationOutbox.updateOne({ _id: delivery.outboxId }, { $set: { state: outboxState } });
    await EmergencyRecipient.updateMany({ outboxId: delivery.outboxId }, { $set: { state: outboxState } });
  }
  return success({ received: true, matched: Boolean(delivery), state: deliveryState });
}
