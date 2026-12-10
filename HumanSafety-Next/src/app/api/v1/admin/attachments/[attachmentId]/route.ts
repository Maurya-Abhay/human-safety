import type { NextRequest } from "next/server";
import { isValidObjectId } from "mongoose";
import { HttpError } from "@/lib/errors";
import { AuditLog, Attachment, Incident, OrganizationApplication } from "@/server/db/models";
import { adminContext, adminFailure } from "@/server/admin/route";
import { readPrivateAttachment, safeAttachmentFilename } from "@/server/storage/attachments";

type Params = { params: Promise<{ attachmentId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const ctx = await adminContext(request);
    const { attachmentId } = await params;
    if (!isValidObjectId(attachmentId) || attachmentId.length !== 24) {
      throw new HttpError(404, "NOT_FOUND", "Attachment not found.");
    }

    const attachment = await Attachment.findOne({ _id: attachmentId, scanStatus: "clean" }).select("+pathname").lean() as {
      _id: unknown; resourceType: "incident" | "organization-application"; resourceId: unknown;
      pathname: string; filename: string; contentType: string; size: number;
    } | null;
    if (!attachment) throw new HttpError(404, "NOT_FOUND", "Attachment not found.");

    const permission = attachment.resourceType === "incident" ? "incidents.moderate" : "organizations.review";
    if (!ctx.granted.has(permission)) throw new HttpError(403, "FORBIDDEN", "Permission denied.");

    const linked = attachment.resourceType === "incident"
      ? await Incident.exists({ _id: attachment.resourceId, attachmentIds: attachment._id })
      : await OrganizationApplication.exists({ _id: attachment.resourceId, documentIds: attachment._id });
    if (!linked) throw new HttpError(404, "NOT_FOUND", "Attachment not found.");

    const file = await readPrivateAttachment(attachment.pathname);
    if (!file) throw new HttpError(404, "NOT_FOUND", "Attachment is no longer available.");
    await AuditLog.create({
      actorId: ctx.staffId,
      actorType: "staff",
      action: "attachment.downloaded",
      resourceType: attachment.resourceType,
      resourceId: String(attachment.resourceId),
      requestId: ctx.requestId,
      metadata: { attachmentId: String(attachment._id) },
    });

    const filename = safeAttachmentFilename(attachment.filename);
    return new Response(file.stream, {
      headers: {
        "Content-Type": attachment.contentType,
        "Content-Length": String(attachment.size),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox allow-downloads; default-src 'none'",
      },
    });
  } catch (error) {
    return adminFailure(error);
  }
}
