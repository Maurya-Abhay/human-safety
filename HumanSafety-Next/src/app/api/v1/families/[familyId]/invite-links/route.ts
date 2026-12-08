import type { NextRequest } from "next/server";
import QRCode from "qrcode";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, Family, FamilyInviteLink, FamilyMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { INVITE_LINK_TTL_HOURS, MAX_ACTIVE_INVITE_LINKS, hashInviteCode, inviteDeepLink, newInviteCode } from "@/server/mobile/family-invite-link";

type Params = { familyId: string };
const SCHEME = process.env.APP_SCHEME?.trim() || "humansafety";

async function requireManager(familyId: string, userId: string) {
  if (!(await FamilyMember.exists({ familyId, userId, state: "active", role: { $in: ["owner", "admin"] } }))) throw new HttpError(403, "FORBIDDEN", "Only the family owner or an administrator can manage invitation links.");
}

/** Active single-use invitation links (never the codes themselves). */
export const GET = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const familyId = objectId((await params).familyId, "Family");
  await requireManager(familyId, ctx.userId);
  const items = await FamilyInviteLink.find({ familyId, state: "active", expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).limit(MAX_ACTIVE_INVITE_LINKS).lean() as { _id: unknown; expiresAt: Date; createdAt: Date }[];
  return success({ items: items.map((item) => ({ id: String(item._id), expiresAt: item.expiresAt.toISOString(), createdAt: item.createdAt.toISOString() })) }, ctx.requestId);
});

/** Create a single-use invitation link and QR code. The code is returned once and cannot be read back. Joining it grants membership only, never location access. */
export const POST = route<Params>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "family-invite-link", limit: 10 } });
  const familyId = objectId((await params).familyId, "Family");
  if (!(await Family.exists({ _id: familyId, status: "active" }))) throw new HttpError(404, "NOT_FOUND", "Family not found.");
  await requireManager(familyId, ctx.userId);
  if ((await FamilyInviteLink.countDocuments({ familyId, state: "active", expiresAt: { $gt: new Date() } })) >= MAX_ACTIVE_INVITE_LINKS) throw new HttpError(409, "TOO_MANY_INVITE_LINKS", `This family already has ${MAX_ACTIVE_INVITE_LINKS} active invitation links. Revoke one first.`);
  const code = newInviteCode();
  const expiresAt = new Date(Date.now() + INVITE_LINK_TTL_HOURS * 3_600_000);
  const link = await FamilyInviteLink.create({ familyId, createdBy: ctx.userId, tokenHash: hashInviteCode(code), expiresAt });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.invite-link.created", resourceType: "family_invite_link", resourceId: String(link._id), requestId: ctx.requestId });
  const url = inviteDeepLink(SCHEME, code);
  const qrSvg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 1 });
  const response = success({ id: String(link._id), code, url, qrSvg, expiresAt: expiresAt.toISOString(), singleUse: true, grantsLocationAccess: false }, ctx.requestId);
  response.headers.set("Cache-Control", "no-store");
  return response;
});
