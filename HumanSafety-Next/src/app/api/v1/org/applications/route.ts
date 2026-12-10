import type { NextRequest } from "next/server";
import { z } from "zod";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { Organization, OrganizationApplication, OrganizationMember, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { parseBody, route } from "@/server/mobile/http";
import { applicationFilter, contactPhonePattern } from "@/server/mobile/organization-application-filter";

const ACTIVE_STATES = ["pending", "under-review", "changes-requested"] as const;
const schema = z.object({
  organizationName: z.string().trim().min(2).max(200),
  category: z.enum(["hospital-clinic", "ambulance", "police-help-desk", "petrol-support", "other"]),
  contactEmail: z.string().trim().email().max(200),
  address: z.string().trim().min(5).max(500),
  services: z.array(z.string().trim().min(2).max(100)).max(20).default([]),
  declaration: z.literal(true),
}).strict();

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const filter = applicationFilter(ctx.userId, ctx.user.phone);
  const [applications, activeCount] = await Promise.all([
    OrganizationApplication.find(filter)
      .select("organizationName category contactName contactEmail contactPhone address services state reviewReason createdAt updatedAt")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    OrganizationApplication.countDocuments({ ...filter, state: { $in: ACTIVE_STATES } }),
  ]);
  const verifiedOrganizations = await Organization.find({
    applicationId: { $in: applications.map((application) => application._id) },
    status: "verified",
  }).select("_id applicationId").lean();
  const memberships = await OrganizationMember.find({
    userId: ctx.userId,
    organizationId: { $in: verifiedOrganizations.map((organization) => organization._id) },
    status: "active",
    role: "admin",
  }).select("organizationId").lean();
  const organizationByApplication = new Map(
    verifiedOrganizations
      .map((organization) => [String(organization.applicationId), String(organization._id)]),
  );
  const memberOrganizationIds = new Set(memberships.map((member) => String(member.organizationId)));
  return success({
    items: applications.map((application) => ({
      id: String(application._id),
      organizationName: application.organizationName,
      category: application.category,
      contactName: application.contactName ?? "",
      contactEmail: application.contactEmail ?? "",
      contactPhone: application.contactPhone ?? "",
      address: application.address ?? "",
      services: application.services ?? [],
      state: application.state,
      reviewReason: application.reviewReason ?? null,
      createdAt: application.createdAt.toISOString(),
      updatedAt: application.updatedAt.toISOString(),
      organizationId: organizationByApplication.get(String(application._id)) ?? null,
      organizationLinked: memberOrganizationIds.has(organizationByApplication.get(String(application._id)) ?? ""),
    })),
    activeCount,
  }, ctx.requestId);
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "organization-application", limit: 6 } });
  const body = await parseBody(request, schema);
  const approvedApplication = await OrganizationApplication.exists({
    ...applicationFilter(ctx.userId, ctx.user.phone),
    state: "approved",
  });
  if (approvedApplication) {
    throw new HttpError(409, "APPLICATION_ALREADY_APPROVED", "Your organization application is already approved. Open its organization workspace instead.");
  }
  const legacyActiveCount = await OrganizationApplication.countDocuments({
    applicantId: null,
    contactPhone: { $regex: contactPhonePattern(ctx.user.phone) },
    state: { $in: ACTIVE_STATES },
  });
  if (legacyActiveCount >= 1) {
    throw new HttpError(409, "APPLICATION_LIMIT_REACHED", "You can have only one active organization application at a time.");
  }
  const accountApplicationLimit = 1 - legacyActiveCount;
  const reservation = await User.updateOne(
    {
      _id: ctx.userId,
      $or: [
        { activeOrganizationApplicationCount: { $lt: accountApplicationLimit } },
        { activeOrganizationApplicationCount: { $exists: false } },
      ],
    },
    { $inc: { activeOrganizationApplicationCount: 1 } },
  );
  if (reservation.modifiedCount !== 1) {
    throw new HttpError(409, "APPLICATION_LIMIT_REACHED", "You can have only one active organization application at a time.");
  }

  try {
    const application = await OrganizationApplication.create({
      ...body,
      applicantId: ctx.userId,
      contactName: ctx.user.displayName,
      contactPhone: ctx.user.phone,
    });
    return success({
      id: String(application._id),
      organizationName: application.organizationName,
      state: application.state,
      createdAt: application.createdAt.toISOString(),
      updatedAt: application.updatedAt.toISOString(),
    }, ctx.requestId);
  } catch (error) {
    await User.updateOne({ _id: ctx.userId, activeOrganizationApplicationCount: { $gt: 0 } }, { $inc: { activeOrganizationApplicationCount: -1 } });
    throw error;
  }
});
