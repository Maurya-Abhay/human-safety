import { getSession, ADMIN_COOKIE } from "@/server/auth/session";
import { success, failure } from "@/lib/http";

export async function GET() {
  const auth = await getSession(ADMIN_COOKIE);
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Authentication required.", 401);
  const staff = auth.account as { _id: unknown; name: string; email?: string; role: string; permissions?: string[]; mfaEnabled?: boolean; mfaRequired?: boolean };
  return success({ id: staff._id, name: staff.name, email: staff.email, role: staff.role, permissions: staff.permissions ?? [], mfaEnabled: Boolean(staff.mfaEnabled), mfaRequired: Boolean(staff.mfaRequired) });
}
