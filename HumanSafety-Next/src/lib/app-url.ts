/**
 * The public origin of this deployment, resolved once and shared by every caller (CSRF origin check, emails, share
 * links, sitemap, metadata). Safe to import from the proxy and from server components: no zod, no server-only.
 *
 * Resolution order:
 *   1. NEXT_PUBLIC_APP_URL (trimmed; surrounding quotes pasted into a dashboard are removed)
 *   2. https://$VERCEL_PROJECT_PRODUCTION_URL (set automatically by Vercel)
 *   3. http://localhost:3000 outside production
 *
 * The variables are read through a dynamic key on purpose: a literal `process.env.NEXT_PUBLIC_*` is replaced with its
 * value at build time, so a variable added after the first build would be silently ignored.
 */
const read = (name: string): string | undefined => {
  let value = process.env[name]?.trim();
  if (!value) return undefined;
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1).trim();
  return value || undefined;
};

const withProtocol = (host: string) => (/^https?:\/\//i.test(host) ? host : `https://${host}`);

export function appUrl(): string {
  const configured = read("NEXT_PUBLIC_APP_URL");
  const vercel = read("VERCEL_PROJECT_PRODUCTION_URL");
  const raw = configured ?? (vercel ? withProtocol(vercel) : "http://localhost:3000");
  return raw.replace(/\/+$/, "");
}

/** True when the URL came from NEXT_PUBLIC_APP_URL rather than a fallback (used by the readiness report). */
export function appUrlIsConfigured(): boolean {
  return Boolean(read("NEXT_PUBLIC_APP_URL"));
}

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try { return new URL(withProtocol(value)).origin; } catch { return null; }
}

/**
 * Origins allowed to make cookie-authenticated browser mutations. The canonical URL, this project's own Vercel
 * domains (production, branch and deployment URL, which Vercel sets itself) and optional comma-separated
 * EXTRA_ALLOWED_ORIGINS (for example the same site on a second custom domain).
 */
export function allowedOrigins(): string[] {
  const list = [
    originOf(appUrl()),
    originOf(read("VERCEL_PROJECT_PRODUCTION_URL")),
    originOf(read("VERCEL_URL")),
    originOf(read("VERCEL_BRANCH_URL")),
    ...(read("EXTRA_ALLOWED_ORIGINS")?.split(",").map((item) => originOf(item.trim())) ?? []),
  ];
  return [...new Set(list.filter((origin): origin is string => Boolean(origin)))];
}

export function isAllowedOrigin(origin: string): boolean {
  return allowedOrigins().includes(origin);
}
