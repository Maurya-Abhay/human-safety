import { isAllowedOrigin } from "@/lib/app-url";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { AuditLog, TrustedContact, User } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { parseBody, route } from "@/server/mobile/http";
import { enforceRateLimit, rateLimitKey } from "@/server/security/request";

type Invite = { _id: unknown; ownerId: unknown; name: string; relationship: string; state: string; emailInviteExpiresAt?: Date };

async function findInvite(request: NextRequest, token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(404, "NOT_FOUND", "This invitation link is invalid or expired.");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [byIp, byToken] = await Promise.all([
    enforceRateLimit(rateLimitKey("trusted-contact-invite-ip", ip), 30),
    enforceRateLimit(`trusted-contact-invite-token:${tokenHash}`, 30),
  ]);
  if (!byIp.success || !byToken.success) throw new HttpError(429, "RATE_LIMITED", "Too many requests. Try again shortly.");
  await connectDb();
  const invite = await TrustedContact.findOne({
    emailInviteTokenHash: tokenHash,
    emailInviteExpiresAt: { $gt: new Date() },
    state: { $in: ["invited", "active"] },
  }).select("ownerId name relationship state emailInviteExpiresAt").lean() as Invite | null;
  if (!invite) throw new HttpError(404, "NOT_FOUND", "This invitation link is invalid or expired.");
  return { invite, tokenHash };
}

function protect(response: Response) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export const GET = route<{ token: string }>(async (request: NextRequest, { params }) => {
  const { token } = await params;
  const { invite } = await findInvite(request, token);
  const owner = await User.findOne({ _id: invite.ownerId, status: "active" }).select("displayName").lean() as { displayName?: string } | null;
  if (!owner) throw new HttpError(404, "NOT_FOUND", "This invitation link is invalid or expired.");
  const response = success({
    recipientName: invite.name,
    invitedBy: owner.displayName ?? "A HumanSafety user",
    relationship: invite.relationship,
    state: invite.state,
    expiresAt: invite.emailInviteExpiresAt?.toISOString(),
  });
  return protect(response);
});

export const POST = route<{ token: string }>(async (request: NextRequest, { params }) => {
  const origin = request.headers.get("origin");
  if (!origin || !isAllowedOrigin(origin)) throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "This invitation can only be answered from the HumanSafety website.");
  const body = await parseBody(request, z.object({ response: z.enum(["accepted", "declined"]) }));
  const { token } = await params;
  const { invite, tokenHash } = await findInvite(request, token);
  const accepted = body.response === "accepted";
  const updated = await TrustedContact.findOneAndUpdate(
    { _id: invite._id, emailInviteTokenHash: tokenHash, emailInviteExpiresAt: { $gt: new Date() }, state: { $in: ["invited", "active"] } },
    {
      $set: accepted
        ? { state: "active", consent: true, emailConsent: true, emailVerifiedAt: new Date() }
        : { state: "declined", consent: false, emailConsent: false },
      $unset: { emailInviteTokenHash: "", emailInviteExpiresAt: "" },
    },
    { new: true },
  );
  if (!updated) throw new HttpError(404, "NOT_FOUND", "This invitation link is invalid, expired, or has already been answered.");
  await AuditLog.create({
    actorType: "system",
    action: accepted ? "trusted_contact.email_invitation_accepted" : "trusted_contact.email_invitation_declined",
    resourceType: "trusted_contact",
    resourceId: String(invite._id),
  });
  const response = success({ response: body.response, accepted });
  return protect(response);
});
