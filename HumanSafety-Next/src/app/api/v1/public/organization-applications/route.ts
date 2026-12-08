import { NextRequest } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { OrganizationApplication, OtpChallenge, User } from "@/server/db/models";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { success, failure } from "@/lib/http";
import { validateOrigin, enforceRateLimit, rateLimitKey } from "@/server/security/request";
import { applicationFilter, contactPhonePattern } from "@/server/mobile/organization-application-filter";

const ACTIVE_STATES = ["pending", "under-review", "changes-requested"] as const;
const schema = z.object({
  organizationName: z.string().trim().min(2).max(200),
  category: z.enum(["hospital-clinic", "ambulance", "police-help-desk", "petrol-support", "other"]),
  contactName: z.string().trim().min(2).max(100),
  contactEmail: z.string().trim().email().max(200),
  contactPhone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."),
  password: z.string().min(8).max(128),
  proof: z.string().min(20).max(200),
  address: z.string().trim().min(5).max(500),
  services: z.array(z.string().trim().min(2).max(100)).max(20).default([]),
  declaration: z.literal(true),
}).strict();

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const limited = await enforceRateLimit(rateLimitKey("organization-application", request.headers.get("x-forwarded-for") ?? "unknown"), 3);
  if (!limited.success) return failure("RATE_LIMITED", "Too many requests.", 429);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "The request could not be processed.", 422, parsed.error.issues);
  const phoneLimit = await enforceRateLimit(rateLimitKey("organization-application-phone", parsed.data.contactPhone), 3);
  if (!phoneLimit.success) return failure("RATE_LIMITED", "Too many applications for this phone number. Try again later.", 429);
  await connectDb();

  const { password, proof, ...details } = parsed.data;
  const existingUser = await User.findOne({ phone: details.contactPhone }).select("+passwordHash");
  if (existingUser && existingUser.status !== "active") {
    return failure("ACCOUNT_INACTIVE", "This HumanSafety account cannot submit an application. Contact support.", 403);
  }
  if (existingUser && !(await verifyPassword(password, existingUser.passwordHash))) {
    return failure("APPLICATION_AUTH_FAILED", "The phone, password or verification code was not accepted.", 403);
  }

  const ownerId = existingUser ? String(existingUser._id) : null;
  const ownerFilter = ownerId ? applicationFilter(ownerId, details.contactPhone) : {
    applicantId: null,
    contactPhone: { $regex: contactPhonePattern(details.contactPhone) },
  };
  if (await OrganizationApplication.exists({ ...ownerFilter, state: "approved" })) {
    return failure("APPLICATION_ALREADY_APPROVED", "Your organization application is already approved.", 409);
  }
  const legacyActiveCount = await OrganizationApplication.countDocuments({
    applicantId: null,
    contactPhone: { $regex: contactPhonePattern(details.contactPhone) },
    state: { $in: ACTIVE_STATES },
  });
  if (legacyActiveCount > 0) {
    return failure("APPLICATION_LIMIT_REACHED", "This phone number already has an active organization application.", 409);
  }

  const now = new Date();
  const proofHash = createHash("sha256").update(proof).digest("hex");
  const verifiedProof = await OtpChallenge.findOneAndUpdate(
    {
      target: details.contactPhone,
      purpose: "register",
      proofHash,
      consumedAt: { $ne: null },
      proofUsedAt: null,
      proofExpiresAt: { $gt: now },
    },
    { $set: { proofUsedAt: now } },
    { new: true },
  );
  if (!verifiedProof) return failure("PROOF_INVALID", "Verify this phone number with a new code, then try again.", 403);

  let applicant = existingUser;
  if (!applicant) {
    try {
      applicant = await User.create({
        phone: details.contactPhone,
        displayName: details.contactName,
        passwordHash: await hashPassword(password),
        status: "active",
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        return failure("APPLICATION_AUTH_FAILED", "The phone, password or verification code was not accepted.", 403);
      }
      throw error;
    }
  }

  const reservation = await User.updateOne(
    {
      _id: applicant._id,
      $or: [
        { activeOrganizationApplicationCount: { $lt: 1 - legacyActiveCount } },
        { activeOrganizationApplicationCount: { $exists: false } },
      ],
    },
    { $inc: { activeOrganizationApplicationCount: 1 } },
  );
  if (reservation.modifiedCount !== 1) {
    return failure("APPLICATION_LIMIT_REACHED", "This account already has an active organization application.", 409);
  }

  const statusToken = randomBytes(24).toString("base64url");
  let record;
  try {
    record = await OrganizationApplication.create({
      ...details,
      applicantId: applicant._id,
      contactPhone: applicant.phone,
      statusTokenHash: createHash("sha256").update(statusToken).digest("hex"),
    });
  } catch (error) {
    await User.updateOne({ _id: applicant._id, activeOrganizationApplicationCount: { $gt: 0 } }, { $inc: { activeOrganizationApplicationCount: -1 } });
    throw error;
  }

  const response = success({ id: record.id, state: "pending", statusToken });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
