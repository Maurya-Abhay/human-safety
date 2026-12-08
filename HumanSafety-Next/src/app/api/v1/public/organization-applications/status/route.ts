import type { NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { isValidObjectId, Types } from "mongoose";
import { z } from "zod";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Attachment, OrganizationApplication } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { parseBody, route } from "@/server/mobile/http";
import { enforceRateLimit, validateOrigin } from "@/server/security/request";

const schema = z.object({ reference: z.string().length(24), statusToken: z.string().min(20).max(100) });
const NOT_FOUND = new HttpError(404, "NOT_FOUND", "No application matches this reference and status code.");

/** Anonymous status check. The reference and one-time code authorize status and submitted-detail access; the code itself is never returned. */
export const POST = route(async (request: NextRequest) => {
  if (!validateOrigin(request)) throw new HttpError(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed.");
  const { reference, statusToken } = await parseBody(request, schema);
  const [byIp, byRef] = await Promise.all([enforceRateLimit(`app-status-ip:${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"}`, 20), enforceRateLimit(`app-status:${reference}`, 6)]);
  if (!byIp.success || !byRef.success) throw new HttpError(429, "RATE_LIMITED", "Too many attempts. Try again later.");
  if (!isValidObjectId(reference)) throw NOT_FOUND;
  await connectDb();
  const doc = await OrganizationApplication.findById(reference)
    .select(
      "+statusTokenHash organizationName category contactName contactEmail contactPhone address services documentIds state reviewReason createdAt updatedAt"
    )
    .lean() as {
    statusTokenHash?: string;
    organizationName: string;
    category: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    address: string;
    services: string[];
    documentIds?: Types.ObjectId[];
    state: string;
    reviewReason?: string;
    createdAt?: Date;
    updatedAt: Date;
  } | null;
  const supplied = createHash("sha256").update(statusToken).digest();
  const stored = doc?.statusTokenHash ? Buffer.from(doc.statusTokenHash, "hex") : null;
  if (!doc || !stored || stored.length !== supplied.length || !timingSafeEqual(stored, supplied)) throw NOT_FOUND;
  const attachments = doc.documentIds?.length
    ? await Attachment.find({
        _id: { $in: doc.documentIds },
        resourceType: "organization-application",
        resourceId: reference,
      })
        .select("filename")
        .lean() as Array<{ filename: string }>
    : [];
  return success({
    organizationName: doc.organizationName,
    category: doc.category,
    contactName: doc.contactName,
    contactEmail: doc.contactEmail,
    contactPhone: doc.contactPhone,
    address: doc.address,
    services: doc.services,
    documents: attachments.map((attachment) => attachment.filename),
    submittedAt: (doc.createdAt ?? doc.updatedAt).toISOString(),
    state: doc.state,
    updatedAt: doc.updatedAt.toISOString(),
    message: doc.state === "changes-requested" ? doc.reviewReason ?? null : null,
    notice: "Approval verifies the organization's details. It does not guarantee availability or response.",
  });
});
