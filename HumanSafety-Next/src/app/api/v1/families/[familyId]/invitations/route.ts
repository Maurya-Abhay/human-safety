import { entitlementsFor } from "@/server/entitlements";
import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { env } from "@/lib/env";
import { AuditLog, Family, FamilyInvitation, FamilyMember, NotificationOutbox, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { notificationChannelEnabled, notifyUser, renderNotificationTemplate } from "@/server/notifications/notify";
import { encryptSecret } from "@/server/security/mfa";

const schema = z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."), role: z.enum(["admin", "member"]).default("member") });
type Params = { familyId: string };

async function requireManager(familyId: string, userId: string) {
  if (!(await FamilyMember.exists({ familyId, userId, state: "active", role: { $in: ["owner", "admin"] } }))) throw new HttpError(403, "FORBIDDEN", "Only the family owner or an administrator can manage invitations.");
}

export const GET = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const id = objectId((await params).familyId, "Family");
  await requireManager(id, ctx.userId);
  const items = await FamilyInvitation.find({ familyId: id }).sort({ createdAt: -1 }).limit(50).lean();
  return success({ items: items.map((i) => ({ id: String(i._id), role: i.role, state: i.state === "pending" && i.expiresAt <= new Date() ? "expired" : i.state, expiresAt: i.expiresAt.toISOString() })) }, ctx.requestId);
});

export const POST = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-invite", limit: 10 } });
  const body = await parseBody(request, schema);
  const id = objectId((await params).familyId, "Family");
  const family = await Family.findOne({ _id: id, status: "active" }).lean() as { _id: unknown; name: string } | null;
  if (!family) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  await requireManager(id, ctx.userId);
  if (body.phone === ctx.user.phone) throw new HttpError(422, "SELF_INVITE_NOT_ALLOWED", "You cannot invite your own number.");
  if ((await FamilyInvitation.countDocuments({ familyId: id, state: "pending", expiresAt: { $gt: new Date() } })) >= entitlementsFor(ctx.user).maxFamilyPendingInvitations) throw new HttpError(409, "TOO_MANY_INVITATIONS", "This family has 20 pending invitations. Revoke some first.");

  const invitee = await User.findOne({ phone: body.phone, status: "active" }).select("_id").lean() as { _id: unknown } | null;
  if (invitee && (await FamilyMember.exists({ familyId: id, userId: invitee._id, state: "active" }))) throw new HttpError(409, "ALREADY_MEMBER", "This person is already a family member.");
  const hash = createHash("sha256").update(body.phone).digest("hex");
  const existing = await FamilyInvitation.findOne({ familyId: id, inviteePhoneHash: hash, state: "pending", expiresAt: { $gt: new Date() } }).lean();
  if (existing) return success({ id: String(existing._id), state: "pending", expiresAt: existing.expiresAt.toISOString(), repeated: true }, ctx.requestId);

  const invitation = await FamilyInvitation.create({ familyId: id, invitedBy: ctx.userId, inviteeId: invitee?._id ?? null, inviteePhoneHash: hash, role: body.role, state: "pending", expiresAt: new Date(Date.now() + 7 * 86_400_000) });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.invitation.created", resourceType: "family_invitation", resourceId: String(invitation._id), requestId: ctx.requestId });

  let delivery = "in-app-invitation";
  if (invitee) await notifyUser(String(invitee._id), { type: "family.invitation", title: "Family invitation", body: `${ctx.user.displayName} invited you to join ${family.name}. Open the app to accept or decline.`, data: { invitationId: String(invitation._id) }, pushBody: "You have a family invitation." });
  const smsAllowed = !invitee || await notificationChannelEnabled(String(invitee._id), "family.invitation", "sms");
  if (smsAllowed && env.SMS_PROVIDER === "twilio" && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER) {
    const fallback = `HumanSafety: You have been invited to join ${family.name}. Sign in to the HumanSafety app to review and accept or decline this invitation. It expires in 7 days.`;
    const message = await renderNotificationTemplate("family-invitation", "sms", { familyName: family.name }, { subject: "", body: fallback });
    const key = `family-invite:${invitation._id}:sms`;
    await NotificationOutbox.updateOne({ idempotencyKey: key }, { $setOnInsert: { idempotencyKey: key, channel: "sms", recipientHash: hash, recipientEncrypted: encryptSecret(body.phone), messageEncrypted: encryptSecret(message.body), templateKey: "family-invitation", state: "queued" } }, { upsert: true });
    delivery = "sms-queued";
  }
  return success({ id: String(invitation._id), state: "pending", expiresAt: invitation.expiresAt.toISOString(), registeredUser: Boolean(invitee), delivery }, ctx.requestId);
});
