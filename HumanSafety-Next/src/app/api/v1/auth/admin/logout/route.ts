import { revokeSession, ADMIN_COOKIE, ADMIN_PENDING_COOKIE } from "@/server/auth/session";
import { success } from "@/lib/http";

export async function POST() {
  await revokeSession(ADMIN_COOKIE);
  await revokeSession(ADMIN_PENDING_COOKIE);
  return success({ loggedOut: true });
}
