import "server-only";
import { getSession, ADMIN_COOKIE } from "@/server/auth/session";
import { permissionsFor, type Permission } from "@/server/authorization/permissions";

export async function requireAdmin(permission?: Permission) {
  const auth = await getSession(ADMIN_COOKIE);
  if (!auth || auth.session.accountType !== "staff") return null;
  const staff = auth.account as {
    role: string;
    permissions?: string[];
    status?: string;
    mfaRequired?: boolean;
    mfaEnabled?: boolean;
  };
  if (staff.status && staff.status !== "active") return null;
  if (staff.mfaRequired && !staff.mfaEnabled) return null;
  const granted = permissionsFor(staff.role, staff.permissions);
  if (permission && !granted.has(permission)) return null;
  return auth;
}
