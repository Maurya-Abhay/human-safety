import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { env } from "@/lib/env";
import { AdminPasswordResetToken } from "@/server/db/models";
import { escapeHtml, sendTransactionalEmail } from "@/server/email/mailer";

/** Creates a one-time password-setup link. Only the hash is stored. */
export async function sendStaffInvitation(input: {
  staffId: string;
  email: string;
  name: string;
}) {
  if (!env.NEXT_PUBLIC_APP_URL) {
    throw new Error("NEXT_PUBLIC_APP_URL is required to create staff invitations.");
  }

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  // Invitations stay valid for a day (people open email later); the link only sets a password, and MFA is still required at first sign-in.
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const token = await AdminPasswordResetToken.create({
    staffId: input.staffId,
    tokenHash,
    expiresAt,
  });

  const invitationUrl = new URL(
    `/admin-reset-password?token=${encodeURIComponent(rawToken)}`,
    env.NEXT_PUBLIC_APP_URL,
  ).toString();

  try {
    const email = await sendTransactionalEmail({
      to: input.email,
      subject: "You are invited to HumanSafety Admin",
      text: `Hello ${input.name}, an Administrator invited you to HumanSafety. Use this one-time link to set your password: ${invitationUrl}. It expires in 24 hours. If you were not expecting this invitation, ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#17212b"><h2>Welcome to HumanSafety Admin</h2><p>Hello ${escapeHtml(input.name)},</p><p>An Administrator created a staff account for you. Use the button below to set your password. This one-time link expires in 24 hours.</p><p><a href="${escapeHtml(invitationUrl)}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:600">Set your password</a></p><p>After setting your password, sign in and complete the required authenticator setup.</p><p>If you were not expecting this invitation, ignore this email.</p></div>`,
    });
    // Keep the previous link valid until the provider accepts this new invitation.
    await AdminPasswordResetToken.updateMany(
      { staffId: input.staffId, usedAt: null, _id: { $ne: token._id } },
      { $set: { usedAt: new Date() } },
    );
    return { tokenId: String(token._id), emailId: email.id, expiresAt };
  } catch (error) {
    await AdminPasswordResetToken.updateOne(
      { _id: token._id, usedAt: null },
      { $set: { usedAt: new Date() } },
    );
    throw error;
  }
}
