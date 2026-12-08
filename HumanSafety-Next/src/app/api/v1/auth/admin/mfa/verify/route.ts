import { NextRequest } from "next/server";
import { z } from "zod";
import { verifySync } from "otplib";
import { connectDb } from "@/server/db/mongoose";
import { StaffAccount, AuditLog } from "@/server/db/models";
import { ADMIN_COOKIE, ADMIN_PENDING_COOKIE, createSession, getSession, revokeSession } from "@/server/auth/session";
import { decryptSecret } from "@/server/security/mfa";
import { success, failure } from "@/lib/http";
import { enforceRateLimit, validateOrigin } from "@/server/security/request";
import { recordSecurityEvent } from "@/server/security/events";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const auth = await getSession(ADMIN_PENDING_COOKIE);
  if (!auth || auth.session.accountType !== "staff") return failure("MFA_CHALLENGE_EXPIRED", "Sign in again to continue.", 401);
  if ((auth.account as { mustChangePassword?: boolean }).mustChangePassword) {
    return failure("PASSWORD_CHANGE_REQUIRED", "Change the temporary password before verifying MFA.", 403);
  }
  const limited = await enforceRateLimit(`admin-mfa:${String(auth.account._id)}`, 6);
  if (!limited.success) return failure("RATE_LIMITED", "Too many verification attempts.", 429);
  const parsed = z.object({ code: z.string().regex(/^\d{6}$/) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Enter a six-digit authenticator code.", 422);

  await connectDb();
  const staff = await StaffAccount.findById(auth.account._id).select("+mfaSecretEncrypted");
  if (!staff || staff.status !== "active" || !staff.mfaEnabled || !staff.mfaSecretEncrypted) {
    return failure("MFA_NOT_CONFIGURED", "MFA is not configured for this account.", 403);
  }
  let valid = false;
  try { valid = verifySync({ token: parsed.data.code, secret: decryptSecret(staff.mfaSecretEncrypted) }).valid; } catch { valid = false; }
  if (!valid) {
    await recordSecurityEvent(request, "auth.mfa.failed", { actorId: staff.id });
    return failure("MFA_INVALID", "The authenticator code is invalid.", 401);
  }

  await createSession(staff.id, "staff", ADMIN_COOKIE);
  await revokeSession(ADMIN_PENDING_COOKIE);
  await AuditLog.create({ actorId: staff._id, actorType: "staff", action: "admin.login.mfa_verified", resourceType: "staff_session", resourceId: staff.id });
  return success({ authenticated: true, account: { id: staff.id, name: staff.name, role: staff.role } });
}
