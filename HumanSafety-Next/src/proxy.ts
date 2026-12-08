import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Runs only for the API and the authenticated Admin Console pages.
 *  - API: CSRF origin check for mutations (native clients, webhooks and cron carry no browser cookies and pass through).
 *  - Admin pages: strict per-request nonce CSP and `no-store`. A nonce forces dynamic rendering, so the public marketing
 *    pages are deliberately NOT matched here: they stay static and CDN-cached with the CSP set in next.config.ts.
 */
export function proxy(request: NextRequest) {
  const isApi = request.nextUrl.pathname.startsWith("/api/");
  if (isApi && MUTATING.has(request.method)) {
    const origin = request.headers.get("origin");
    const hasCookie = Boolean(request.headers.get("cookie"));
    const hasBearer = request.headers.get("authorization")?.toLowerCase().startsWith("bearer ") ?? false;
    let allowed = true;
    if (origin) {
      try { allowed = origin === new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").origin; } catch { allowed = false; }
    } else if (hasCookie && !hasBearer) {
      allowed = false;
    }
    if (!allowed) {
      return NextResponse.json({ success: false, error: { code: "ORIGIN_NOT_ALLOWED", message: "The request origin is not allowed.", details: [] } }, { status: 403 });
    }
  }
  if (isApi) {
    const apiResponse = NextResponse.next();
    apiResponse.headers.set("Cache-Control", "no-store");
    return apiResponse;
  }
  const nonce = Buffer.from(randomUUID()).toString("base64");
  const development = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob:",
    `font-src 'self' data:`,
    `style-src 'self' 'nonce-${nonce}'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    `connect-src 'self'${development ? " ws: wss:" : ""}`,
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/api/:path*", "/admin", "/admin/:path*", "/admin-login", "/admin-first-login", "/admin-forgot-password", "/admin-reset-password", "/admin-mfa"],
};
