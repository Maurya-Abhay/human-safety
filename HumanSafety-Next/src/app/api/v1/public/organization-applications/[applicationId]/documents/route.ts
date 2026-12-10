import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { HttpError } from "@/lib/errors";
import { failure, success } from "@/lib/http";
import { Attachment, AuditLog, OrganizationApplication } from "@/server/db/models";
import { objectId, route } from "@/server/mobile/http";
import { enforceRateLimit, validateOrigin } from "@/server/security/request";
import { deletePrivateAttachment, isDuplicateAttachmentError, storeScannedAttachment } from "@/server/storage/attachments";

export const POST = route<{ applicationId: string }>(async (request: NextRequest, { params }) => {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const applicationId = objectId((await params).applicationId, "Application");
  const limited = await enforceRateLimit(`organization-application-documents:${applicationId}`, 5);
  if (!limited.success) return failure("RATE_LIMITED", "Too many document uploads. Try again later.", 429);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "INVALID_UPLOAD", "A multipart file upload is required.");
  }
  const statusToken = form.get("statusToken");
  const file = form.get("file");
  if (typeof statusToken !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(statusToken)) {
    throw new HttpError(404, "NOT_FOUND", "Application not found.");
  }
  const statusTokenHash = createHash("sha256").update(statusToken).digest("hex");
  const application = await OrganizationApplication.findOne({
    _id: applicationId,
    statusTokenHash,
    state: { $in: ["pending", "under-review", "changes-requested"] },
  }).select("_id").lean();
  if (!application) throw new HttpError(404, "NOT_FOUND", "Application not found.");
  if (!(file instanceof File)) throw new HttpError(422, "ATTACHMENT_REQUIRED", "Choose a file to upload.");

  const stored = await storeScannedAttachment("organization-application", applicationId, file);
  let attachmentId: string | null = null;
  let createdAttachment = false;
  let blobNeedsCleanup = true;
  try {
    let attachment;
    try {
      attachment = await Attachment.create({
        resourceType: "organization-application",
        resourceId: applicationId,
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
      attachment = await Attachment.findOne({ resourceType: "organization-application", resourceId: applicationId, digest: stored.digest })
        .select("_id filename contentType size").lean();
      if (!attachment) throw error;
      await deletePrivateAttachment(stored.pathname);
      blobNeedsCleanup = false;
    }

    attachmentId = String(attachment._id);
    const linked = await OrganizationApplication.updateOne(
      {
        _id: applicationId,
        statusTokenHash,
        state: { $in: ["pending", "under-review", "changes-requested"] },
        $expr: { $lt: [{ $size: { $ifNull: ["$documentIds", []] } }, 5] },
      },
      { $addToSet: { documentIds: attachment._id } },
    );
    if (linked.modifiedCount !== 1 && !(await OrganizationApplication.exists({ _id: applicationId, statusTokenHash, documentIds: attachment._id }))) {
      throw new HttpError(409, "ATTACHMENT_LIMIT_OR_CLOSED", "The application is closed or already has the maximum of five documents.");
    }
    if (createdAttachment) {
      await AuditLog.create({ actorType: "system", action: "organization-application.document.uploaded", resourceType: "organization-application", resourceId: applicationId, metadata: { contentType: stored.contentType, size: stored.size } });
    }
    return success({ id: attachmentId, filename: stored.filename, contentType: stored.contentType, size: stored.size, scanStatus: "clean" });
  } catch (error) {
    const cleanupTasks: Promise<unknown>[] = [];
    if (attachmentId && createdAttachment) {
      cleanupTasks.push(OrganizationApplication.updateOne({ _id: applicationId }, { $pull: { documentIds: attachmentId } }));
      cleanupTasks.push(Attachment.deleteOne({ _id: attachmentId }));
    }
    if (blobNeedsCleanup) cleanupTasks.push(deletePrivateAttachment(stored.pathname));
    const cleanupResults = await Promise.allSettled(cleanupTasks);
    const cleanupFailures = cleanupResults.filter((result) => result.status === "rejected");
    if (cleanupFailures.length) {
      console.error("Unattached organization document cleanup failed", cleanupFailures.length);
      throw new HttpError(503, "ATTACHMENT_CLEANUP_FAILED", "The upload could not be attached safely. Contact support before retrying.");
    }
    throw error;
  }
});
