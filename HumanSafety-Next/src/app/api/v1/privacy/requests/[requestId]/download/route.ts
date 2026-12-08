import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { AuditLog, PrivacyRequest } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { buildUserExport } from "@/server/mobile/export";
import { objectId, parseBody, route } from "@/server/mobile/http";
import { requirePassword } from "@/server/mobile/reauth";

/** POST (not GET) so the password can be re-checked and the response is never cached or logged as a URL. */
export const POST = route<{ requestId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "privacy-download", limit: 5 } });
  const { password } = await parseBody(request, z.object({ password: z.string().min(1).max(128) }));
  await requirePassword(ctx.userId, password);
  const item = await PrivacyRequest.findOne({ _id: objectId((await params).requestId, "Request"), userId: ctx.userId, type: "export" });
  if (!item) throw new HttpError(404, "NOT_FOUND", "Export request not found.");
  if (item.state !== "ready" || !item.readyUntil || item.readyUntil.getTime() <= Date.now()) throw new HttpError(410, "EXPORT_EXPIRED", "This export is no longer available. Request a new one.");
  const data = await buildUserExport(ctx.userId);
  if (!item.completedAt) await PrivacyRequest.updateOne({ _id: item._id }, { $set: { completedAt: new Date() } });
  await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "privacy.export.downloaded", resourceType: "privacy-request", resourceId: String(item._id), requestId: ctx.requestId });
  return success(data, ctx.requestId);
});
