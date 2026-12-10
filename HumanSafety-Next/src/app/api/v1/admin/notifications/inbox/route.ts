import { NextRequest } from "next/server";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { StaffInboxNotification } from "@/server/db/models";
import { validateOrigin } from "@/server/security/request";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  await connectDb();
  const items = await StaffInboxNotification.find({ staffId: auth.account._id })
    .sort({ createdAt: -1 }).limit(25).select("title body readAt createdAt").lean();
  return success({ items: items.map((item) => ({
    id: String(item._id),
    title: item.title,
    body: item.body,
    read: Boolean(item.readAt),
    createdAt: item.createdAt,
  })) });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Sign in to the Admin Console.", 401);
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const body = await request.json().catch(() => null) as { id?: unknown } | null;
  if (typeof body?.id !== "string" || !/^[a-f\d]{24}$/i.test(body.id)) return failure("VALIDATION_ERROR", "A valid announcement ID is required.", 422);
  await connectDb();
  const updated = await StaffInboxNotification.updateOne(
    { _id: body.id, staffId: auth.account._id },
    { $set: { readAt: new Date() } },
  );
  if (updated.matchedCount !== 1) return failure("NOT_FOUND", "Announcement not found.", 404);
  return success({ id: body.id, read: true });
}
