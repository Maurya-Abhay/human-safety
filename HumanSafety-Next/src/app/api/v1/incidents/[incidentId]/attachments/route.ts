import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Attachment, AuditLog, Incident } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { deletePrivateAttachment, isDuplicateAttachmentError, storeScannedAttachment } from "@/server/storage/attachments";

export const POST = route<{ incidentId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request, { rate: { key: "incident-attachment", limit: 5 } });
  const incidentId = objectId((await params).incidentId, "Incident");
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "INVALID_UPLOAD", "A multipart file upload is required.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(422, "ATTACHMENT_REQUIRED", "Choose a file to upload.");
  if (!(await Incident.exists({ _id: incidentId, reporterId: ctx.userId }))) {
    throw new HttpError(404, "NOT_FOUND", "Incident not found.");
  }

  const stored = await storeScannedAttachment("incident", incidentId, file);
  let attachmentId: string | null = null;
  let createdAttachment = false;
  let blobNeedsCleanup = true;
  try {
    let attachment;
    try {
      attachment = await Attachment.create({
        resourceType: "incident",
        resourceId: incidentId,
        uploadedBy: ctx.userId,
        pathname: stored.pathname,
        filename: stored.filename,
        contentType: stored.contentType,
        size: stored.size,
        digest: stored.digest,
        scanStatus: "clean",
      });
      createdAttachment = true;
    } catch (error) {
      if (!isDuplicateAttachmentError(error)) throw error;
      attachment = await Attachment.findOne({ resourceType: "incident", resourceId: incidentId, digest: stored.digest })
        .select("_id filename contentType size").lean();
      if (!attachment) throw error;
      await deletePrivateAttachment(stored.pathname);
      blobNeedsCleanup = false;
    }

    attachmentId = String(attachment._id);
    const linked = await Incident.updateOne(
      {
        _id: incidentId,
        reporterId: ctx.userId,
        status: { $nin: ["resolved", "dismissed"] },
        $expr: { $lt: [{ $size: { $ifNull: ["$attachmentIds", []] } }, 5] },
      },
      { $addToSet: { attachmentIds: attachment._id } },
    );
    if (linked.modifiedCount !== 1 && !(await Incident.exists({ _id: incidentId, reporterId: ctx.userId, attachmentIds: attachment._id }))) {
      throw new HttpError(409, "ATTACHMENT_LIMIT_OR_CLOSED", "The report is closed or already has the maximum of five attachments.");
    }
    if (createdAttachment) {
      await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "incident.attachment.uploaded", resourceType: "incident", resourceId: incidentId, requestId: ctx.requestId, metadata: { contentType: stored.contentType, size: stored.size } });
    }
    return success({ id: attachmentId, filename: stored.filename, contentType: stored.contentType, size: stored.size, scanStatus: "clean" }, ctx.requestId);
  } catch (error) {
    const cleanupTasks: Promise<unknown>[] = [];
    if (attachmentId && createdAttachment) {
      cleanupTasks.push(Incident.updateOne({ _id: incidentId }, { $pull: { attachmentIds: attachmentId } }));
      cleanupTasks.push(Attachment.deleteOne({ _id: attachmentId }));
    }
    if (blobNeedsCleanup) cleanupTasks.push(deletePrivateAttachment(stored.pathname));
    const cleanupResults = await Promise.allSettled(cleanupTasks);
    const cleanupFailures = cleanupResults.filter((result) => result.status === "rejected");
    if (cleanupFailures.length) {
      console.error("Unattached private file cleanup failed", cleanupFailures.length);
      throw new HttpError(503, "ATTACHMENT_CLEANUP_FAILED", "The upload could not be attached safely. Contact support before retrying.");
    }
    throw error;
  }
});
