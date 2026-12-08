import "server-only";
import { getSession, ADMIN_COOKIE } from "@/server/auth/session";
import { permissionsFor, type Permission } from "@/server/authorization/permissions";

/** Permissions of the signed-in staff member, for server-rendered Admin pages. */
export async function currentPermissions(): Promise<Set<Permission>> {
  const auth = await getSession(ADMIN_COOKIE);
  const staff = auth?.account as { role?: string; permissions?: string[] } | undefined;
  return permissionsFor(staff?.role ?? "", staff?.permissions);
}
