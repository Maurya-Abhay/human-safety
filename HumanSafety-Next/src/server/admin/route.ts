import { logServerError } from "@/lib/diagnostics";
import "server-only";
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { failure } from "@/lib/http";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { permissionsFor } from "@/server/authorization/permissions";
import { enforceRateLimit, validateOrigin } from "@/server/security/request";
import { AdminError, type AdminContext } from "@/server/admin/engine";
import { HttpError } from "@/lib/errors";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Authenticates the staff member, enforces Origin on cookie-authenticated mutations and rate-limits writes. */
export async function adminContext(request: NextRequest): Promise<AdminContext> {
  const requestId = `req_${randomUUID()}`;
  const mutating = MUTATING.has(request.method);
  if (mutating && !validateOrigin(request)) throw new AdminError(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed.");
  const auth = await requireAdmin();
  if (!auth) throw new AdminError(401, "UNAUTHENTICATED", "Sign in to the Admin Console to continue.");
  const staffId = String(auth.account._id);
  if (mutating) {
    const limit = await enforceRateLimit(`admin-write:${staffId}`, 60);
    if (!limit.success) throw new AdminError(429, "RATE_LIMITED", "Too many changes in a short time. Wait a moment and try again.");
  }
  const staff = auth.account as { role: string; permissions?: string[] };
  await connectDb();
  return { staffId, granted: permissionsFor(staff.role, staff.permissions), requestId };
}

export function adminFailure(error: unknown) {
  if (error instanceof HttpError) return failure(error.code, error.message, error.status);
  logServerError("admin-api", error);
  return failure("INTERNAL_ERROR", "Something went wrong. Please try again.", 500);
}
