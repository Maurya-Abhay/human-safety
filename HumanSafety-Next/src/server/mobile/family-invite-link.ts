import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Join codes are 256-bit random values; only their hash is stored, and each code works once. */
export const INVITE_LINK_TTL_HOURS = 24;
export const MAX_ACTIVE_INVITE_LINKS = 5;
export const INVITE_CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const newInviteCode = () => randomBytes(32).toString("base64url");
export const hashInviteCode = (code: string) => createHash("sha256").update(code).digest("hex");

/** App deep link that a QR scanner or messaging app can open. The code is only ever in the link the manager shares. */
export function inviteDeepLink(scheme: string, code: string) {
  return `${scheme}://family/join?code=${encodeURIComponent(code)}`;
}
