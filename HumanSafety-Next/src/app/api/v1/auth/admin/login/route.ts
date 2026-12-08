import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDb } from "@/server/db/mongoose";
import { StaffAccount } from "@/server/db/models";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { recordSecurityEvent } from "@/server/security/events";
import { createSession, ADMIN_COOKIE, ADMIN_PENDING_COOKIE } from "@/server/auth/session";
import { success, failure } from "@/lib/http";
import { validateOrigin, enforceRateLimit, rateLimitKey } from "@/server/security/request";

const schema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
});

// Verified against when the email is unknown, so response time does not reveal which emails exist.
const timingDecoy = hashPassword("timing-decoy-not-a-real-password");

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limited = await enforceRateLimit(rateLimitKey("admin-login", ip), 5);
  if (!limited.success) {
    await recordSecurityEvent(request, "auth.login.rate_limited");
    return failure("RATE_LIMITED", "Too many login attempts. Try again later.", 429);
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "Invalid email or password.", 422);

  const emailLimited = await enforceRateLimit(rateLimitKey("admin-login-email", parsed.data.email.toLowerCase()), 8);
  if (!emailLimited.success) {
    await recordSecurityEvent(request, "auth.login.rate_limited", { email: parsed.data.email });
    return failure("RATE_LIMITED", "Too many login attempts. Try again later.", 429);
  }

  await connectDb();
  const staff = await StaffAccount.findOne({ email: parsed.data.email.toLowerCase() })
    .select("+passwordHash")
    .lean();
  const passwordOk = await verifyPassword(parsed.data.password, staff ? staff.passwordHash : await timingDecoy);
  if (!staff || !passwordOk) {
    await recordSecurityEvent(request, "auth.login.failed", { actorId: staff ? String(staff._id) : undefined, email: parsed.data.email });
    return failure("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }
  if (staff.status !== "active") {
    await recordSecurityEvent(request, "auth.login.blocked_account", { actorId: String(staff._id) });
    return failure("ACCOUNT_UNAVAILABLE", "This account is unavailable.", 403);
  }

  if (staff.mustChangePassword) {
    await createSession(staff._id.toString(), "staff", ADMIN_PENDING_COOKIE);
    return success({ requiresPasswordChange: true, account: { id: staff._id, name: staff.name, role: staff.role } });
  }

  if (staff.mfaEnabled) {
    await createSession(staff._id.toString(), "staff", ADMIN_PENDING_COOKIE);
    return success({ requiresMfaChallenge: true, account: { id: staff._id, name: staff.name, role: staff.role } });
  }

  if (staff.mfaRequired) {
    await createSession(staff._id.toString(), "staff", ADMIN_PENDING_COOKIE);
    return success({ requiresMfaSetup: true, account: { id: staff._id, name: staff.name, role: staff.role } });
  }

  await createSession(staff._id.toString(), "staff", ADMIN_COOKIE);
  await recordSecurityEvent(request, "auth.login.succeeded", { actorId: String(staff._id) });
  return success({ authenticated: true, account: { id: staff._id, name: staff.name, role: staff.role } });
}
