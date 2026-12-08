import { NextRequest } from "next/server";
import { z } from "zod";
import { verifySync } from "otplib";
import { createHash, randomBytes } from "node:crypto";
import { getSession, ADMIN_COOKIE, ADMIN_PENDING_COOKIE, createSession, revokeSession } from "@/server/auth/session";
import { StaffAccount, AuditLog } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { success, failure } from "@/lib/http";
import { decryptSecret } from "@/server/security/mfa";
import { validateOrigin, enforceRateLimit } from "@/server/security/request";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const pending = await getSession(ADMIN_PENDING_COOKIE);
  if (pending && (pending.account as { mustChangePassword?: boolean }).mustChangePassword) {
    return failure("PASSWORD_CHANGE_REQUIRED", "Change the temporary password before setting up MFA.", 403);
  }
  const auth = pending ?? await getSession(ADMIN_COOKIE);
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Admin authentication required.", 401);
  const limited = await enforceRateLimit(`mfa-setup:${String(auth.account._id)}`, 6);
  if (!limited.success) return failure("RATE_LIMITED", "Too many verification attempts.", 429);
  const parsed = z.object({ code: z.string().regex(/^\d{6}$/) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "A six-digit code is required.", 422);
  await connectDb();
  const staff = await StaffAccount.findById(auth.account._id).select("+mfaSecretEncrypted");
  if (!staff?.mfaSecretEncrypted || staff.status !== "active") return failure("MFA_NOT_SETUP", "Start MFA setup first.", 400);
  let valid = false;
  try { valid = verifySync({ token: parsed.data.code, secret: decryptSecret(staff.mfaSecretEncrypted) }).valid; } catch { valid = false; }
  if (!valid) return failure("MFA_INVALID", "The MFA code is invalid.", 400);
  const recoveryCodes = Array.from({ length: 10 }, () => randomBytes(5).toString("hex").toUpperCase());
  const recoveryCodeHashes = recoveryCodes.map((code) => createHash("sha256").update(code).digest("hex"));
  await StaffAccount.updateOne({ _id: staff._id }, { $set: { mfaEnabled: true, mfaRequired: true, recoveryCodeHashes } });
  if (pending) {
    await createSession(staff.id, "staff", ADMIN_COOKIE);
    await revokeSession(ADMIN_PENDING_COOKIE);
  }
  await AuditLog.create({ actorId: staff._id, actorType: "staff", action: "admin.mfa.enabled", resourceType: "staff_account", resourceId: staff.id });
  return success({ enabled: true, authenticated: Boolean(pending), recoveryCodes });
}
