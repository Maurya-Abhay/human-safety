import "server-only";
import { HttpError } from "@/lib/errors";
import { verifyPassword } from "@/server/auth/password";
import { User } from "@/server/db/models";
import { enforceRateLimit } from "@/server/security/request";

/** Recent re-authentication for sensitive actions (data export, deletion). Rate limited per user. */
export async function requirePassword(userId: string, password: string) {
  const limit = await enforceRateLimit(`reauth:${userId}`, 5);
  if (!limit.success) throw new HttpError(429, "RATE_LIMITED", "Too many attempts. Try again later.");
  const user = await User.findOne({ _id: userId, status: "active" }).select("+passwordHash");
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new HttpError(403, "REAUTH_FAILED", "The password is incorrect.");
}
