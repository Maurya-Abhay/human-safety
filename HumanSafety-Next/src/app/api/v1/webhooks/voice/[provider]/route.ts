import { NextRequest } from "next/server";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { env } from "@/lib/env";
import { connectDb } from "@/server/db/mongoose";
import { NotificationDelivery, NotificationOutbox, EmergencyRecipient } from "@/server/db/models";
import { mapVoiceStatus, validTwilioSignatureAny } from "@/server/voice/status";

const callbackSchema = z.object({
  CallSid: z.string().min(5),
  CallStatus: z.enum(["queued", "initiated", "ringing", "in-progress", "completed", "busy", "failed", "no-answer", "canceled"]),
});

/** Twilio voice status callback: reconciles real call outcomes into delivery state. Signature-verified. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "twilio" || env.VOICE_PROVIDER !== "twilio" || !env.TWILIO_AUTH_TOKEN) {
    return failure("WEBHOOK_NOT_CONFIGURED", "This voice webhook provider is not configured.", 503);
  }
  const signature = request.headers.get("x-twilio-signature") ?? "";
  const form = new URLSearchParams(await request.text());
  // Behind a proxy request.url may differ from the URL Twilio signed, so the canonical public URL is also accepted.
  const canonical = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}${new URL(request.url).pathname}`;
  if (!signature || !validTwilioSignatureAny(env.TWILIO_AUTH_TOKEN, [request.url, canonical], form, signature)) {
    return failure("WEBHOOK_SIGNATURE_INVALID", "The Twilio webhook signature is invalid.", 401);
  }
  const parsed = callbackSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Invalid Twilio voice callback.", 422);
  const { state, errorCode } = mapVoiceStatus(parsed.data.CallStatus);
  await connectDb();
  const existing = await NotificationDelivery.findOne({ providerId: parsed.data.CallSid, provider: "twilio-voice" }).sort({ createdAt: -1 });
  // Callbacks can arrive out of order: never move a final state (delivered/failed) back to "sent".
  if (existing && state === "sent" && ["provider-delivered", "failed"].includes(existing.state)) return success({ received: true, matched: true, state: existing.state });
  const delivery = existing ? await NotificationDelivery.findOneAndUpdate({ _id: existing._id }, { $set: { state, errorCode, lastAttemptAt: new Date() } }, { new: true }) : null;
  if (delivery) {
    await NotificationOutbox.updateOne({ _id: delivery.outboxId }, { $set: { state } });
    await EmergencyRecipient.updateMany({ outboxId: delivery.outboxId }, { $set: { state } });
  }
  return success({ received: true, matched: Boolean(delivery), state });
}
