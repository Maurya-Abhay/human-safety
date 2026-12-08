import { NextRequest } from "next/server";
import { z } from "zod";
import { verifySync } from "otplib";
import { getSession, ADMIN_COOKIE } from "@/server/auth/session";
import { StaffAccount, AuditLog } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { success, failure } from "@/lib/http";
import { verifyPassword } from "@/server/auth/password";
import { decryptSecret } from "@/server/security/mfa";
import { validateOrigin, enforceRateLimit } from "@/server/security/request";

const schema = z.object({
  password: z.string().min(8).max(128),
  code: z.string().regex(/^\d{6}$/).optional(),
  reason: z.string().trim().min(5).max(500),
});

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(ADMIN_COOKIE);
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Admin authentication required.", 401);
  const limited = await enforceRateLimit(`mfa-disable:${String(auth.account._id)}`, 3);
  if (!limited.success) return failure("RATE_LIMITED", "Too many attempts. Try again later.", 429);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Password, reason and an active MFA code are required.", 422);

  await connectDb();
  const staff = await StaffAccount.findById(auth.account._id).select("+passwordHash +mfaSecretEncrypted");
  if (!staff || staff.status !== "active" || !(await verifyPassword(parsed.data.password, staff.passwordHash))) {
    return failure("REAUTHENTICATION_FAILED", "The password could not be verified.", 401);
  }
  if (staff.mfaEnabled) {
    if (!parsed.data.code || !staff.mfaSecretEncrypted) return failure("MFA_REQUIRED", "Enter the current authenticator code to disable MFA.", 403);
    let valid = false;
    try { valid = verifySync({ token: parsed.data.code, secret: decryptSecret(staff.mfaSecretEncrypted) }).valid; } catch { valid = false; }
    if (!valid) return failure("MFA_INVALID", "The authenticator code is invalid.", 401);
  }

  await StaffAccount.updateOne({ _id: staff._id }, { $set: { mfaEnabled: false, mfaRequired: false, recoveryCodeHashes: [] }, $unset: { mfaSecretEncrypted: 1 } });
  await AuditLog.create({ actorId: staff._id, actorType: "staff", action: "admin.mfa.disabled", resourceType: "staff_account", resourceId: staff.id, reason: parsed.data.reason });
  return success({ enabled: false, required: false });
}
