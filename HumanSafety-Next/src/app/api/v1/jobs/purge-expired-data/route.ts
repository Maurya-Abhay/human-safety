import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { failure, success } from "@/lib/http";
import {
  AiConversation, AiMessage, Attachment, AuditLog, ContactSubmission, DeviceEvent, DirectoryReport, EmergencyRecipient,
  Incident, InAppNotification, JobRun, LocationAccessLog, LocationPoint, LocationShare, NotificationDelivery,
  NotificationOutbox, OrganizationApplication, SupportMessage, SupportTicket,
} from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { runJob } from "@/server/jobs";
import { deletePrivateAttachment } from "@/server/storage/attachments";

async function handler(request: NextRequest) {
  await connectDb();
  const runKey = `purge-expired-data:${request.headers.get("x-job-run-key") ?? randomUUID()}`;
  const previousRun = await JobRun.findOne({ runKey }).lean();
  if (previousRun?.state === "succeeded") return success({ deduplicated: true });
  let runId: string;
  if (previousRun) {
    if (previousRun.state === "started" && Date.now() - new Date(previousRun.startedAt).getTime() < 4 * 60_000) {
      return failure("JOB_ALREADY_STARTED", "A run with this key is still in progress.", 409);
    }
    const resumedRun = await JobRun.findOneAndUpdate(
      { _id: previousRun._id, state: previousRun.state },
      { $set: { state: "started", startedAt: new Date(), completedAt: null, resultSummary: {} }, $inc: { attempts: 1 } },
      { new: true },
    );
    if (!resumedRun) return failure("JOB_ALREADY_STARTED", "A run with this key is still in progress.", 409);
    runId = String(resumedRun._id);
  } else {
    const newRun = await JobRun.create({ jobKey: "purge-expired-data", runKey, state: "started" });
    runId = String(newRun._id);
  }
  try {
  const now = new Date();
  const cutoff90d = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const cutoff180d = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
  const auditCutoff = new Date(now);
  auditCutoff.setUTCFullYear(auditCutoff.getUTCFullYear() - 2);
  const expiredConversations = await AiConversation.find({ retentionUntil: { $lt: now } }).select("_id").sort({ retentionUntil: 1 }).limit(100).lean();
  const conversationIds = expiredConversations.map((conversation) => conversation._id);
  if (conversationIds.length) {
    await AiConversation.updateMany({ _id: { $in: conversationIds }, retentionUntil: { $lt: now }, state: "active" }, { $set: { state: "deleted" } });
  }
  const expiredMessages = conversationIds.length
    ? await AiMessage.find({ conversationId: { $in: conversationIds } }).select("_id").limit(1000).lean()
    : [];
  if (expiredMessages.length) await AiMessage.deleteMany({ _id: { $in: expiredMessages.map((message) => message._id) } });
  const conversationsWithMessages = conversationIds.length
    ? await AiMessage.distinct("conversationId", { conversationId: { $in: conversationIds } })
    : [];
  const conversationsReadyToDelete = conversationIds.filter((id) => !conversationsWithMessages.some((remainingId) => String(remainingId) === String(id)));
  const expiredConversationRecords = conversationsReadyToDelete.length
    ? await AiConversation.deleteMany({ _id: { $in: conversationsReadyToDelete }, retentionUntil: { $lt: now } })
    : { deletedCount: 0 };

  const [expiredIncidents, expiredApplications, expiredTickets] = await Promise.all([
    Incident.find({
      status: { $in: ["resolved", "dismissed"] },
      contentPurgedAt: { $exists: false },
      $or: [
        { resolvedAt: { $lt: cutoff90d } },
        { resolvedAt: { $exists: false }, updatedAt: { $lt: cutoff90d } },
      ],
    }).select("_id").sort({ resolvedAt: 1, updatedAt: 1 }).limit(100).lean(),
    OrganizationApplication.find({
      personalDataPurgedAt: { $exists: false },
      $or: [
        { retentionClosedAt: { $exists: true } },
        {
          state: { $in: ["approved", "rejected", "suspended"] },
          $or: [
            { decidedAt: { $lt: cutoff90d } },
            { decidedAt: { $exists: false }, updatedAt: { $lt: cutoff90d } },
          ],
        },
        { state: { $in: ["pending", "under-review", "changes-requested"] }, updatedAt: { $lt: cutoff180d } },
      ],
    }).select("_id state").sort({ updatedAt: 1 }).limit(100).lean(),
    SupportTicket.find({
      status: "closed",
      contentPurgedAt: { $exists: false },
      $or: [
        { contentPurgeStartedAt: { $exists: true } },
        { closedAt: { $lt: cutoff90d } },
        { closedAt: { $exists: false }, updatedAt: { $lt: cutoff90d } },
      ],
    }).select("_id").sort({ closedAt: 1, updatedAt: 1 }).limit(100).lean(),
  ]);
  const incidentIds = expiredIncidents.map((incident) => incident._id);
  const applicationCandidateIds = expiredApplications.map((application) => application._id);
  const staleApplicationIds = expiredApplications
    .filter((application) => ["pending", "under-review", "changes-requested"].includes(application.state))
    .map((application) => application._id);
  if (staleApplicationIds.length) {
    await OrganizationApplication.updateMany(
      { _id: { $in: staleApplicationIds }, state: { $in: ["pending", "under-review", "changes-requested"] }, updatedAt: { $lt: cutoff180d } },
      { $set: { state: "rejected", decidedAt: now, retentionClosedAt: now, reviewReason: "Closed after the application retention period." }, $unset: { statusTokenHash: "" } },
    );
  }
  const eligibleApplications = applicationCandidateIds.length
    ? await OrganizationApplication.find({
        _id: { $in: applicationCandidateIds },
        personalDataPurgedAt: { $exists: false },
        $or: [
          { retentionClosedAt: { $exists: true } },
          {
            state: { $in: ["approved", "rejected", "suspended"] },
            $or: [
              { decidedAt: { $lt: cutoff90d } },
              { decidedAt: { $exists: false }, updatedAt: { $lt: cutoff90d } },
            ],
          },
        ],
      }).select("_id").lean()
    : [];
  const applicationIds = eligibleApplications.map((application) => application._id);

  const expiredAttachments = await Attachment.find({
    $or: [
      { resourceType: "incident", resourceId: { $in: incidentIds } },
      { resourceType: "organization-application", resourceId: { $in: applicationIds } },
    ],
  }).select("+pathname").sort({ createdAt: 1 }).limit(20).lean() as Array<{
    _id: unknown; resourceType: "incident" | "organization-application"; resourceId: unknown; pathname: string;
  }>;
  await Promise.all(expiredAttachments.map(async (attachment) => {
    await deletePrivateAttachment(attachment.pathname);
    await Attachment.deleteOne({ _id: attachment._id });
    if (attachment.resourceType === "incident") {
      await Incident.updateOne({ _id: attachment.resourceId }, { $pull: { attachmentIds: attachment._id } });
    } else {
      await OrganizationApplication.updateOne({ _id: attachment.resourceId }, { $pull: { documentIds: attachment._id } });
    }
  }));

  const [remainingIncidentFiles, remainingApplicationFiles] = await Promise.all([
    Attachment.find({ resourceType: "incident", resourceId: { $in: incidentIds } }).select("resourceId").lean(),
    Attachment.find({ resourceType: "organization-application", resourceId: { $in: applicationIds } }).select("resourceId").lean(),
  ]);
  const incidentIdsWithFiles = new Set(remainingIncidentFiles.map((file) => String(file.resourceId)));
  const applicationIdsWithFiles = new Set(remainingApplicationFiles.map((file) => String(file.resourceId)));
  const incidentsReadyToScrub = incidentIds.filter((id) => !incidentIdsWithFiles.has(String(id)));
  const applicationsReadyToScrub = applicationIds.filter((id) => !applicationIdsWithFiles.has(String(id)));

  const [incidentsScrubbed, applicationsScrubbed] = await Promise.all([
    incidentsReadyToScrub.length
      ? Incident.updateMany(
          { _id: { $in: incidentsReadyToScrub }, status: { $in: ["resolved", "dismissed"] }, contentPurgedAt: { $exists: false } },
          {
            $set: { contentPurgedAt: now, reporterId: null, description: "Report details removed after the retention period.", additionalInfo: [], attachmentIds: [] },
            $unset: { resolutionReason: "" },
          },
        )
      : { modifiedCount: 0 },
    applicationsReadyToScrub.length
      ? OrganizationApplication.updateMany(
          { _id: { $in: applicationsReadyToScrub }, personalDataPurgedAt: { $exists: false } },
          {
            $set: {
              personalDataPurgedAt: now,
              organizationName: "Archived application",
              contactName: "Removed",
              contactEmail: "removed@invalid.invalid",
              contactPhone: "removed",
              address: "Application details removed after the retention period.",
              services: [],
              reviewReason: "Application details removed after the retention period.",
              documentIds: [],
            },
            $unset: { statusTokenHash: "" },
          },
        )
      : { modifiedCount: 0 },
  ]);

  const expiredTicketIds = expiredTickets.map((ticket) => ticket._id);
  if (expiredTicketIds.length) {
    await SupportTicket.updateMany(
      { _id: { $in: expiredTicketIds }, status: "closed", contentPurgedAt: { $exists: false }, contentPurgeStartedAt: { $exists: false } },
      { $set: { contentPurgeStartedAt: now, requesterId: null, subject: "Closed ticket details removed after the retention period." } },
    );
  }
  const purgeableTickets = expiredTicketIds.length
    ? await SupportTicket.find({ _id: { $in: expiredTicketIds }, status: "closed", contentPurgeStartedAt: { $exists: true }, contentPurgedAt: { $exists: false } }).select("_id").lean()
    : [];
  const purgeableTicketIds = purgeableTickets.map((ticket) => ticket._id);
  const ticketMessages = purgeableTicketIds.length
    ? await SupportMessage.find({ ticketId: { $in: purgeableTicketIds } }).select("_id").limit(1000).lean()
    : [];
  if (ticketMessages.length) await SupportMessage.deleteMany({ _id: { $in: ticketMessages.map((message) => message._id) } });
  const remainingTicketIds = purgeableTicketIds.length
    ? await SupportMessage.distinct("ticketId", { ticketId: { $in: purgeableTicketIds } })
    : [];
  const ticketsReadyToMark = purgeableTicketIds.filter((id) => !remainingTicketIds.some((remainingId) => String(remainingId) === String(id)));
  const ticketsScrubbed = ticketsReadyToMark.length
    ? await SupportTicket.updateMany(
        { _id: { $in: ticketsReadyToMark }, status: "closed", contentPurgeStartedAt: { $exists: true }, contentPurgedAt: { $exists: false } },
        { $set: { contentPurgedAt: now }, $unset: { contentPurgeStartedAt: "" } },
      )
    : { modifiedCount: 0 };

  const expiredOutbox = await NotificationOutbox.find({
    createdAt: { $lt: cutoff90d },
    $or: [
      { state: { $in: ["sent", "provider-delivered", "failed", "cancelled", "queued"] } },
      { state: "sending", updatedAt: { $lt: cutoff90d } },
    ],
  }).select("_id").limit(500).lean();
  const expiredOutboxIds = expiredOutbox.map((item) => item._id);
  if (expiredOutboxIds.length) {
    await EmergencyRecipient.updateMany(
      { outboxId: { $in: expiredOutboxIds }, state: { $in: ["queued", "sending"] } },
      { $set: { state: "failed" }, $unset: { outboxId: "" } },
    );
  }
  const deliveries = expiredOutboxIds.length
    ? await NotificationDelivery.deleteMany({ outboxId: { $in: expiredOutboxIds } })
    : { deletedCount: 0 };
  const outbox = expiredOutboxIds.length
    ? await NotificationOutbox.deleteMany({ _id: { $in: expiredOutboxIds } })
    : { deletedCount: 0 };

  const [expiredLocationPoints, expiredEvents, expiredNotifications, expiredShares, expiredAccessLogs, expiredAudits, expiredContacts, expiredDirectoryReports] = await Promise.all([
    LocationPoint.find({ capturedAt: { $lt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) } }).select("_id").limit(1000).lean(),
    DeviceEvent.find({ createdAt: { $lt: cutoff90d } }).select("_id").limit(500).lean(),
    InAppNotification.find({ createdAt: { $lt: cutoff90d } }).select("_id").limit(500).lean(),
    LocationShare.find({ expiresAt: { $lt: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000) } }).select("_id").limit(500).lean(),
    LocationAccessLog.find({ at: { $lt: cutoff90d } }).select("_id").limit(500).lean(),
    AuditLog.find({ createdAt: { $lt: auditCutoff } }).select("_id").limit(500).lean(),
    ContactSubmission.find({ createdAt: { $lt: cutoff90d } }).select("_id").limit(500).lean(),
    DirectoryReport.find({
      $or: [
        { status: { $in: ["reviewed", "dismissed"] }, updatedAt: { $lt: cutoff90d } },
        { status: "new", createdAt: { $lt: cutoff180d } },
      ],
    }).select("_id").limit(500).lean(),
  ]);
  const [locations, events, notifications, shares, accessLogs, auditLogs, contacts, directoryReports] = await Promise.all([
    LocationPoint.deleteMany({ _id: { $in: expiredLocationPoints.map((item) => item._id) } }),
    DeviceEvent.deleteMany({ _id: { $in: expiredEvents.map((item) => item._id) } }),
    InAppNotification.deleteMany({ _id: { $in: expiredNotifications.map((item) => item._id) } }),
    LocationShare.deleteMany({ _id: { $in: expiredShares.map((item) => item._id) } }),
    LocationAccessLog.deleteMany({ _id: { $in: expiredAccessLogs.map((item) => item._id) } }),
    AuditLog.deleteMany({ _id: { $in: expiredAudits.map((item) => item._id) } }),
    ContactSubmission.deleteMany({ _id: { $in: expiredContacts.map((item) => item._id) } }),
    DirectoryReport.deleteMany({ _id: { $in: expiredDirectoryReports.map((item) => item._id) } }),
  ]);
  const summary = {
    locationsDeleted: locations.deletedCount,
    aiMessagesDeleted: expiredMessages.length,
    aiConversationsDeleted: expiredConversationRecords.deletedCount,
    deviceEventsDeleted: events.deletedCount,
    notificationsDeleted: notifications.deletedCount,
    expiredSharesDeleted: shares.deletedCount,
    locationAccessLogsDeleted: accessLogs.deletedCount,
    auditLogsDeleted: auditLogs.deletedCount,
    contactSubmissionsDeleted: contacts.deletedCount,
    directoryReportsDeleted: directoryReports.deletedCount,
    notificationDeliveriesDeleted: deliveries.deletedCount,
    notificationOutboxDeleted: outbox.deletedCount,
    attachmentsDeleted: expiredAttachments.length,
    incidentsScrubbed: incidentsScrubbed.modifiedCount,
    applicationsScrubbed: applicationsScrubbed.modifiedCount,
    supportTicketsScrubbed: ticketsScrubbed.modifiedCount,
    supportMessagesDeleted: ticketMessages.length,
  };
  await JobRun.updateOne({ _id: runId }, { $set: { state: "succeeded", completedAt: new Date(), resultSummary: summary } });
  return success(summary);
  } catch (error) {
    await JobRun.updateOne(
      { _id: runId },
      { $set: { state: "failed", completedAt: new Date(), resultSummary: { error: error instanceof Error ? error.name : "unknown" } } },
    );
    throw error;
  }
}

export const maxDuration = 60;

export const GET = (request: NextRequest) => runJob("purge-expired-data", request, () => handler(request));
export const POST = GET;
