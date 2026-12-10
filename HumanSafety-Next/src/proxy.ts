import { isAllowedOrigin } from "@/lib/app-url";
import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Public, anonymous, non-personal GET endpoints that are the same for every visitor. They may be cached at the CDN
 * so every page view does not hit the database. Everything else under /api stays `no-store`.
 */
const PUBLIC_CACHE: Record<string, string> = {
  "/api/v1/public/config": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
  "/api/v1/public/faq": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
  "/api/v1/public/organization-categories": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
  "/api/v1/public/pricing": "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
  "/api/v1/billing/plans": "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
  "/api/v1/public/app-release": "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
  "/api/v1/public/maintenance": "public, max-age=15, s-maxage=30, stale-while-revalidate=120",
};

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
      allowed = isAllowedOrigin(origin);
    } else if (hasCookie && !hasBearer) {
      allowed = false;
    }
    if (!allowed) {
      return NextResponse.json({ success: false, error: { code: "ORIGIN_NOT_ALLOWED", message: "The request origin is not allowed.", details: [] } }, { status: 403 });
    }
  }
  if (isApi) {
    const apiResponse = NextResponse.next();
    const cacheable = (request.method === "GET" || request.method === "HEAD") && !request.headers.get("authorization") && !request.headers.get("cookie")
      ? PUBLIC_CACHE[request.nextUrl.pathname] : undefined;
    apiResponse.headers.set("Cache-Control", cacheable ?? "no-store");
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
