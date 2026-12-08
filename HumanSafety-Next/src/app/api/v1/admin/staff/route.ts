import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { StaffAccount, AuditLog } from "@/server/db/models";
import { hashPassword } from "@/server/auth/password";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, rateLimitKey, validateOrigin } from "@/server/security/request";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  role: z.enum(["Administrator", "Support", "Organization Reviewer", "Moderator"]),
  password: z.string().min(12).max(128),
  confirmPassword: z.string().min(12).max(128),
}).refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "Password entries do not match.",
});

export async function GET() {
  const auth = await requireAdmin("staff.read");
  if (!auth || (auth.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can view staff accounts.", 403);
  }
  await connectDb();
  const items = await StaffAccount.find()
    .select("_id name email role permissions status mfaRequired mfaEnabled invitationPending createdAt")
    .sort({ createdAt: -1 })
    .lean();
  return success({
    items: items.map((item) => ({
      id: String(item._id),
      name: item.name,
      email: item.email,
      role: item.role,
      permissions: item.permissions,
      status: item.status,
      mfaRequired: item.mfaRequired,
      mfaEnabled: item.mfaEnabled,
      invitationPending: Boolean(item.invitationPending),
    })),
  });
}

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await requireAdmin("staff.write");
  if (!auth || (auth.account as { role?: string }).role !== "Administrator") {
    return failure("FORBIDDEN", "Only an Administrator can create staff accounts.", 403);
  }

  const limited = await enforceRateLimit(rateLimitKey("admin-staff-create", String(auth.account._id)), 10);
  if (!limited.success) return failure("RATE_LIMITED", "Too many staff accounts created. Try again later.", 429);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter valid staff details and matching passwords of at least 12 characters.", 422, parsed.error.issues);

  await connectDb();
  const email = parsed.data.email.toLowerCase();
  if (await StaffAccount.exists({ email })) return failure("STAFF_EXISTS", "A staff account already exists.", 409);

  const staff = await StaffAccount.create({
    name: parsed.data.name,
    email,
    passwordHash: await hashPassword(parsed.data.password),
    role: parsed.data.role,
    permissions: [],
    mustChangePassword: true,
    mfaRequired: true,
    mfaEnabled: false,
    invitationPending: false,
    status: "active",
  });

  try {
    await AuditLog.create({
      actorId: auth.account._id,
      actorType: "staff",
      action: "staff.account.created",
      resourceType: "staff",
      resourceId: staff.id,
      reason: "Administrator created a staff account with a temporary password that must be changed at first sign-in.",
      metadata: { role: staff.role, mustChangePassword: true, mfaRequired: true },
    });
  } catch {
    await StaffAccount.deleteOne({ _id: staff._id, mustChangePassword: true });
    return failure("AUDIT_LOG_UNAVAILABLE", "The staff account could not be recorded and was not created.", 503);
  }

  return success({ id: staff.id, role: staff.role, status: staff.status, mustChangePassword: true, mfaRequired: true });
}
