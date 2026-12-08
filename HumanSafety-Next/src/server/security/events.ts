import "server-only";
import type { NextRequest } from "next/server";
import { fingerprint } from "@/server/security/fingerprint";
import { AuditLog } from "@/server/db/models";


/**
 * Records a sign-in / MFA / session security event in the audit log (shown on Admin > Security).
 * Raw IPs and emails are never stored, only keyed fingerprints. Never throws: logging must not break sign-in.
 */
export async function recordSecurityEvent(
  request: NextRequest,
  action: string,
  options: { actorId?: string; actorType?: "staff" | "user" | "system"; resourceType?: string; email?: string; metadata?: Record<string, unknown> } = {},
) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    await AuditLog.create({
      actorId: options.actorId ?? null,
      actorType: options.actorType ?? (options.actorId ? "staff" : "system"),
      action,
      resourceType: options.resourceType ?? "staff_session",
      resourceId: options.actorId ?? null,
      ipHash: fingerprint(ip),
      metadata: { ...(options.email ? { emailFingerprint: fingerprint(options.email.toLowerCase()) } : {}), userAgent: request.headers.get("user-agent")?.slice(0, 160), ...(options.metadata ?? {}) },
    });
  } catch (error) {
    console.error("Security event not recorded", error instanceof Error ? error.name : "unknown");
  }
}
