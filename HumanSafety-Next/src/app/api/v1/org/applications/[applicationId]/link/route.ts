import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { Organization, OrganizationApplication, OrganizationMember } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { objectId, route } from "@/server/mobile/http";
import { contactPhonePattern } from "@/server/mobile/organization-application-filter";

export const POST = route(async (request: NextRequest, { params }: { params: Promise<{ applicationId: string }> }) => {
  const ctx = await userContext(request, { rate: { key: "organization-application-link", limit: 5 } });
  const { applicationId: rawId } = await params;
  const applicationId = objectId(rawId, "Application");
  const phoneMatch = { $regex: contactPhonePattern(ctx.user.phone) };
  const ownership = {
    _id: applicationId,
    state: "approved",
    $or: [
      { applicantId: ctx.userId },
      { applicantId: null, contactPhone: phoneMatch },
    ],
  };
  const application = await OrganizationApplication.findOne(ownership).select("applicantId").lean() as { applicantId: unknown } | null;
  if (!application) throw new HttpError(404, "NOT_FOUND", "Approved application not found.");

  const organization = await Organization.findOne({ applicationId, status: "verified" }).select("_id").lean() as { _id: unknown } | null;
  if (!organization) throw new HttpError(409, "ORGANIZATION_NOT_READY", "The approved organization is not ready to link yet.");

  if (!application.applicantId) {
    const claimed = await OrganizationApplication.updateOne(
      { ...ownership, applicantId: null },
      { $set: { applicantId: ctx.userId } },
    );
    if (claimed.modifiedCount !== 1) {
      const alreadyClaimed = await OrganizationApplication.exists({ _id: applicationId, state: "approved", applicantId: ctx.userId });
      if (!alreadyClaimed) throw new HttpError(404, "NOT_FOUND", "Approved application not found.");
    }
  }

  const existingMembership = await OrganizationMember.findOne({ organizationId: organization._id, userId: ctx.userId })
    .select("status")
    .lean() as { status: string } | null;
  if (existingMembership && existingMembership.status !== "active") {
    throw new HttpError(403, "ORGANIZATION_ACCESS_INACTIVE", "Organization access has been disabled. Contact support.");
  }
  if (existingMembership) {
    const updatedMembership = await OrganizationMember.updateOne(
      { organizationId: organization._id, userId: ctx.userId, status: "active" },
      { $set: { role: "admin" } },
    );
    if (updatedMembership.matchedCount !== 1) {
      throw new HttpError(403, "ORGANIZATION_ACCESS_INACTIVE", "Organization access has been disabled. Contact support.");
    }
  } else {
    await OrganizationMember.create({ organizationId: organization._id, userId: ctx.userId, role: "admin", status: "active" });
  }
  return success({ organizationId: String(organization._id), linked: true }, ctx.requestId);
});
