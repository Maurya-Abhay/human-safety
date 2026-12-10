import { NextRequest } from "next/server";
import { z } from "zod";
import { success, failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { AdminAnnouncement, AuditLog, InAppNotification, Organization, OrganizationMember, StaffAccount, StaffInboxNotification, User } from "@/server/db/models";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const MAX_RECIPIENTS = 5000;
const BATCH_SIZE = 200;
const announcementSchema = z.object({
  audience: z.enum(["all-users", "organization-members", "staff"]),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(500),
});

export async function GET() {
  const auth = await requireAdmin("notifications.read");
  if (!auth) return failure("FORBIDDEN", "Permission denied.", 403);
  await connectDb();
  const items = await AdminAnnouncement.find().sort({ createdAt: -1 }).limit(25)
    .select("audience title recipientCount status createdAt completedAt").lean();
  return success({ items: items.map((item) => ({
    id: String(item._id),
    audience: item.audience,
    title: item.title,
    recipientCount: item.recipientCount,
    status: item.status,
    createdAt: item.createdAt,
    completedAt: item.completedAt ?? null,
  })) });
}

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin("notifications.write");
  if (!auth || (auth.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can send announcements.", 403);
  }
  const actorId = String(auth.account._id);
  const limit = await enforceRateLimit(rateLimitKey("admin-announcement", actorId), 5, 3600);
  if (!limit.success) return failure("RATE_LIMITED", "Too many announcements. Try again later.", 429);
  const parsed = announcementSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter an audience, title and message.", 422, parsed.error.issues);

  await connectDb();
  let recipientIds: string[];
  if (parsed.data.audience === "staff") {
    const staff = await StaffAccount.find({ status: "active" }).select("_id").limit(MAX_RECIPIENTS + 1).lean();
    if (staff.length > MAX_RECIPIENTS) return failure("AUDIENCE_TOO_LARGE", `The selected audience exceeds the ${MAX_RECIPIENTS.toLocaleString()} recipient limit.`, 422);
    recipientIds = staff.map((item) => String(item._id));
  } else {
    const activeOrganizationMemberIds = parsed.data.audience === "organization-members"
      ? await OrganizationMember.distinct("userId", {
        status: "active",
        organizationId: { $in: await Organization.distinct("_id", { status: "verified" }) },
      })
      : undefined;
    const filter = parsed.data.audience === "all-users"
      ? { status: "active" }
      : { status: "active", _id: { $in: activeOrganizationMemberIds } };
    const users = await User.find(filter).select("_id").limit(MAX_RECIPIENTS + 1).lean();
    if (users.length > MAX_RECIPIENTS) return failure("AUDIENCE_TOO_LARGE", `The selected audience exceeds the ${MAX_RECIPIENTS.toLocaleString()} recipient limit.`, 422);
    recipientIds = users.map((item) => String(item._id));
  }
  if (!recipientIds.length) return failure("EMPTY_AUDIENCE", "There are no active recipients in this audience.", 409);

  const announcement = await AdminAnnouncement.create({
    ...parsed.data,
    recipientCount: 0,
    status: "sending",
    createdBy: auth.account._id,
  });
  try {
    await AuditLog.create({
      actorId: auth.account._id,
      actorType: "staff",
      action: "admin.announcement.created",
      resourceType: "admin-announcement",
      resourceId: String(announcement._id),
      reason: `Administrator sent an in-app announcement to ${parsed.data.audience}.`,
      metadata: { audience: parsed.data.audience, title: parsed.data.title, intendedRecipients: recipientIds.length },
    });
  } catch (error) {
    await AdminAnnouncement.deleteOne({ _id: announcement._id });
    console.error("Could not audit admin announcement", error instanceof Error ? error.name : "unknown error");
    return failure("AUDIT_LOG_UNAVAILABLE", "The announcement could not be recorded. No recipients were notified.", 503);
  }

  const recipientModel = parsed.data.audience === "staff" ? StaffInboxNotification : InAppNotification;
  for (let offset = 0; offset < recipientIds.length; offset += BATCH_SIZE) {
    const batch = recipientIds.slice(offset, offset + BATCH_SIZE);
    const operations = batch.map((recipientId) => ({
      updateOne: {
        filter: parsed.data.audience === "staff"
          ? { staffId: recipientId, broadcastId: announcement._id }
          : { userId: recipientId, broadcastId: announcement._id },
        update: {
          $setOnInsert: parsed.data.audience === "staff"
            ? { staffId: recipientId, broadcastId: announcement._id, title: parsed.data.title, body: parsed.data.body }
            : { userId: recipientId, broadcastId: announcement._id, type: "admin.announcement", title: parsed.data.title, body: parsed.data.body, data: { announcementId: String(announcement._id) } },
        },
        upsert: true,
      },
    }));
    try {
      await recipientModel.bulkWrite(operations, { ordered: false });
    } catch (error) {
      const sentCount = await recipientModel.countDocuments({ broadcastId: announcement._id });
      await AdminAnnouncement.updateOne({ _id: announcement._id }, { $set: { status: "partial", recipientCount: sentCount, completedAt: new Date() } });
      console.error("Admin announcement fan-out stopped", error instanceof Error ? error.name : "unknown error");
      return failure("ANNOUNCEMENT_PARTIAL", `The announcement reached ${sentCount} recipients before delivery stopped. Review the announcement status before sending it again.`, 503);
    }
    const sentCount = Math.min(offset + batch.length, recipientIds.length);
    await AdminAnnouncement.updateOne({ _id: announcement._id }, { $set: { recipientCount: sentCount } });
  }

  await AdminAnnouncement.updateOne(
    { _id: announcement._id },
    { $set: { status: "sent", recipientCount: recipientIds.length, completedAt: new Date() } },
  );
  return success({ id: String(announcement._id), audience: parsed.data.audience, recipientCount: recipientIds.length, status: "sent" });
}
