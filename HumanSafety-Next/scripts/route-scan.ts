import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export type Portal = "user" | "org" | "public" | "admin" | "system";
export type RouteInfo = {
  method: string; path: string; rel: string; file: string; portal: Portal; auth: string; summary: string;
  roles: string[]; orgTypes: string[]; body: string | null; query: string | null; queryParams: string[]; pathParams: string[];
  success: string | null; errors: string[]; pagination: string; idempotency: string; rateLimits: string[]; sideEffects: string[];
};

const API_ROOT = path.resolve(__dirname, "../src/app/api/v1");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : name === "route.ts" ? [full] : [];
  });
}

/** Text from `start` up to the matching close of the bracket at `start`, or up to a depth-0 `;` when `stopAtSemicolon`. */
function balanced(source: string, start: number, stopAtSemicolon = false): string {
  let depth = 0;
  let quote = "";
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = ""; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) { depth--; if (depth < 0) return source.slice(start, i); }
    else if (stopAtSemicolon && ch === ";" && depth === 0) return source.slice(start, i);
  }
  return source.slice(start);
}

const squash = (text: string, max = 700) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)} …` : flat;
};

export function authOf(rel: string, source: string) {
  if (rel.startsWith("jobs/")) return "Cron secret";
  if (rel.startsWith("webhooks/")) return "Provider signature";
  if (source.includes("orgContext(")) return "Organization member";
  if (source.includes("adminContext(") || source.includes("requireAdmin(")) return "Staff";
  if (source.includes("userContext(") || source.includes("getSession(")) return "User";
  return "Public";
}

export function portalOf(rel: string, source: string): Portal {
  if (rel.startsWith("jobs/") || rel.startsWith("webhooks/")) return "system";
  if (rel.startsWith("admin/") || rel.startsWith("auth/admin/")) return "admin";
  if (rel.startsWith("org/")) return "org";
  if (rel === "auth/web-session") return "public";
  if (rel.startsWith("public/") || rel.startsWith("health/") || rel === "billing/plans") return "public";
  return authOf(rel, source) === "Public" && !rel.startsWith("auth/") ? "public" : "user";
}

const OVERRIDES: Record<string, string> = {
  "POST /api/v1/auth/login": "Sign in with phone, password and device. Returns a 15-minute access token and a single-use refresh token.",
  "POST /api/v1/auth/web-session": "Sign in to the private website and set an HttpOnly user session cookie.",
  "GET /api/v1/protection/activity": "Read the signed-in owner's unexpired Protection Mode activity for the private website dashboard.",
  "PUT /api/v1/protection/activity": "Update this app device's Protection Mode activity; the record expires 90 seconds after its latest update.",
  "DELETE /api/v1/protection/activity": "Clear this app device's Protection Mode activity when the mode is turned off.",
  "POST /api/v1/auth/register": "Create an account from a verified OTP proof. Returns tokens for the registering device.",
  "POST /api/v1/auth/otp/request": "Send a one-time code to a phone number (rate limited).",
  "POST /api/v1/auth/otp/verify": "Verify the code and receive a short-lived proof used by registration or password reset.",
  "POST /api/v1/auth/password/forgot": "Request a password-reset code. Always answers the same way so accounts cannot be probed.",
  "POST /api/v1/auth/password/reset": "Set a new password using a verified proof. Signs the person out everywhere.",
  "GET /api/v1/auth/session": "The signed-in user and current device.",
  "POST /api/v1/auth/logout-all": "Sign out every device: access sessions, refresh tokens and push tokens are revoked.",
  "POST /api/v1/auth/mfa/setup": "Start authenticator-app enrolment and return the setup secret.",
  "POST /api/v1/auth/mfa/verify-setup": "Confirm enrolment with a code from the authenticator app.",
  "POST /api/v1/auth/mfa/recovery": "Generate a new set of one-time recovery codes.",
  "POST /api/v1/auth/mfa/disable": "Turn off MFA after re-verification.",
  "POST /api/v1/admin/staff": "Invite a staff member by email with a one-time password-setup link. MFA enrollment is required at first sign-in.",
  "POST /api/v1/admin/staff/{staffId}/resend-invitation": "Resend a pending staff invitation and invalidate the previous setup link after successful delivery.",
};

const VERBS = new Set(["accept", "activate", "cancel", "confirm", "decline", "dismiss", "leave", "login", "logout", "logout-all", "read", "refresh", "register", "request", "reset", "revoke", "stop", "verify", "resolve", "reject", "close", "approve", "unlock", "complete", "start", "release", "acknowledge", "snooze", "forgot"]);
const singular = (word: string) => word.replace(/ies$/, "y").replace(/s$/, "").replace(/-/g, " ");

function fallbackSummary(method: string, apiPath: string) {
  const segments = apiPath.replace("/api/v1/", "").split("/");
  const isItem = /^\{/.test(segments[segments.length - 1]);
  const names = segments.filter((segment) => !segment.startsWith("{"));
  const last = names[names.length - 1] ?? "";
  const parent = names[names.length - 2] ?? "";
  if (method === "GET") return isItem ? `Get one ${singular(last)}.` : `List ${last.replace(/-/g, " ")}.`;
  if (method === "POST" && VERBS.has(last)) return `${last.replace(/-/g, " ")[0].toUpperCase()}${last.replace(/-/g, " ").slice(1)}${parent ? ` (${singular(parent)})` : ""}.`;
  if (method === "POST") return `Create ${singular(last)}.`;
  if (method === "PATCH") return `Update ${singular(last)}.`;
  if (method === "PUT") return `Set ${singular(last)}.`;
  return `Delete or revoke ${singular(last)}.`;
}

/** The slice of source belonging to one HTTP method handler. */
function handlerSlice(source: string, method: string) {
  const start = source.search(new RegExp(`(?:\\/\\*\\*[\\s\\S]*?\\*\\/\\s*)?export\\s+(?:const|async function)\\s+${method}\\b`));
  if (start < 0) return "";
  const rest = source.slice(start + 10);
  const next = rest.search(/\n(?:\/\*\*[\s\S]*?\*\/\s*)?export\s+(?:const|async function)\s+[A-Z]+\b/);
  return next < 0 ? source.slice(start) : source.slice(start, start + 10 + next);
}

function summaryOf(slice: string) {
  const match = slice.match(/^\/\*\*([\s\S]*?)\*\//);
  return match?.[1]?.replace(/^\s*\* ?/gm, "").replace(/\s+/g, " ").trim() ?? "";
}

function schemaFor(source: string, slice: string): string | null {
  let expression: string | null = null;
  const parse = slice.indexOf("parseBody(request,");
  if (parse >= 0) expression = balanced(slice, slice.indexOf("(", parse)).slice(1).replace(/^\s*request\s*,\s*/, "");
  else {
    const safe = slice.match(/(\w+)\.safeParse\(/);
    if (safe && safe[1] !== "parsed") expression = safe[1];
  }
  if (!expression) return null;
  expression = expression.trim();
  if (/^[A-Za-z_]\w*$/.test(expression)) {
    const at = source.search(new RegExp(`const\\s+${expression}\\s*=`));
    if (at < 0) return null;
    expression = balanced(source, source.indexOf("=", at) + 1, true).trim();
  }
  return squash(expression, 1100);
}

function authInfo(source: string, slice: string, portal: Portal, rel: string, method: string) {
  const roles: string[] = [];
  const orgTypes: string[] = [];
  const orgCall = slice.match(/orgContext\(([\s\S]*?)\)\s*;/);
  if (orgCall) {
    const r = orgCall[1].match(/roles:\s*\[([^\]]*)\]/);
    const t = orgCall[1].match(/types:\s*\[([^\]]*)\]/);
    if (r) roles.push(...[...r[1].matchAll(/"([^"]+)"/g)].map((m) => `organization ${m[1]}`));
    if (t) orgTypes.push(...[...t[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  }
  if (portal === "admin") {
    const perms = new Set<string>();
    for (const m of source.matchAll(/granted\.has\("([a-z.-]+)"\)/g)) perms.add(m[1]);
    for (const m of source.matchAll(/requireAdmin\("([a-z.-]+)"\)/g)) perms.add(m[1]);
    roles.push(...[...perms].map((p) => `permission ${p}`));
  }
  void rel; void method;
  return { roles, orgTypes };
}

function errorsFor(source: string, slice: string, portal: Portal, method: string, auth: string) {
  const found = new Map<string, string>();
  const add = (status: number | string, code: string) => found.set(`${status} ${code}`, `${status} ${code}`);
  for (const m of source.matchAll(/new HttpError\(\s*(\d{3})\s*,\s*"([A-Z_]+)"/g)) add(m[1], m[2]);
  for (const m of source.matchAll(/new AdminError\(\s*(\d{3})\s*,\s*"([A-Z_]+)"/g)) add(m[1], m[2]);
  for (const m of source.matchAll(/failure\(\s*"([A-Z_]+)"\s*,\s*(?:"[^"]*"|`[^`]*`)\s*,\s*(\d{3})/g)) add(m[2], m[1]);
  if (auth === "User" || auth === "Organization member") add(401, "UNAUTHENTICATED");
  if (auth === "Staff") { add(401, "UNAUTHENTICATED"); add(403, "FORBIDDEN"); }
  if (method !== "GET" && portal !== "system") add(403, "ORIGIN_NOT_ALLOWED");
  if (slice.includes("parseBody(") || slice.includes("safeParse(")) add(422, "VALIDATION_ERROR");
  if (slice.includes("objectId(") || /isValidObjectId/.test(slice)) add(404, "NOT_FOUND");
  if (slice.includes("orgContext(")) { add(404, "NOT_FOUND"); add(403, "ORGANIZATION_NOT_ACTIVE"); }
  if (slice.includes("requireIdempotencyKey(")) add(400, "IDEMPOTENCY_KEY_REQUIRED");
  if (slice.includes("paginate(")) add(422, "INVALID_CURSOR");
  if (/rate|enforceRateLimit/.test(source) || (method !== "GET" && auth !== "Public" && auth !== "Provider signature" && auth !== "Cron secret")) add(429, "RATE_LIMITED");
  return [...found.values()].sort();
}

function rateLimitsFor(source: string, slice: string, method: string, auth: string) {
  const out: string[] = [];
  for (const m of slice.matchAll(/rate:\s*\{\s*key:\s*"([^"]+)"\s*,\s*limit:\s*(\d+)/g)) out.push(`${m[2]} requests/min per user (${m[1]})`);
  for (const m of slice.matchAll(/enforceRateLimit\(\s*[`"]([^`"$]+)[^,]*,\s*(\d+)/g)) out.push(`${m[2]} requests/min (${m[1].replace(/:$/, "")})`);
  if (!out.length && method !== "GET" && (auth === "User" || auth === "Organization member")) out.push("120 writes/min per user (default)");
  if (!out.length && method !== "GET" && auth === "Staff") out.push("60 writes/min per staff member");
  void source;
  return out;
}

function sideEffects(source: string, slice: string) {
  const effects: [RegExp, string][] = [
    [/notifyUser\(/, "Creates an in-app notification and, when push is configured, queues a push per device."],
    [/AuditLog\.create\(|writeAudit\(/, "Writes an audit-log entry."],
    [/NotificationOutbox/, "Queues SMS/email/push delivery in the notification outbox (delivered by the scheduled job)."],
    [/createEmergency\(/, "Creates an emergency and queues alerts to consenting trusted contacts. Does not contact emergency services."],
    [/cancelEmergency\(/, "Cancels the emergency and notifies everyone who was alerted."],
    [/revokeDevice\(|revokeAllDevices\(/, "Revokes sessions, refresh tokens and push tokens."],
    [/issueTokens\(/, "Issues a new access token and rotating refresh token."],
    [/Razorpay/, "Calls Razorpay."],
    [/sendTransactionalEmail\(/, "Sends email through the configured provider."],
    [/CaseUpdate\.create\(/, "Appends to the case timeline."],
    [/LocationAccessLog\.create\(/, "Records the read in the location access log."],
    [/applyCaseAction\(/, "Moves the case through its state machine; notifies the requester."],
  ];
  void source;
  return effects.filter(([re]) => re.test(slice)).map(([, text]) => text);
}

export function scanRoutes(): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const file of walk(API_ROOT)) {
    const rel = path.relative(API_ROOT, file).replace(/\\/g, "/").replace(/\/route\.ts$/, "");
    const source = readFileSync(file, "utf8");
    const auth = authOf(rel, source);
    const portal = portalOf(rel, source);
    for (const method of METHODS) {
      if (!new RegExp(`export\\s+(?:const|async function)\\s+${method}\\b`).test(source)) continue;
      const slice = handlerSlice(source, method);
      const apiPath = `/api/v1/${rel.replace(/\[(\w+)\]/g, "{$1}")}`;
      const info = authInfo(source, slice, portal, rel, method);
      const queryDef = source.match(/const query = z\.object/) ? schemaFor(source.replace(/parseBody/g, "x"), "query.safeParse(") : null;
      const successAt = slice.indexOf("success(");
      routes.push({
        method, path: apiPath, rel, file: `src/app/api/v1/${rel}/route.ts`, portal, auth,
        summary: OVERRIDES[`${method} ${apiPath}`] || summaryOf(slice) || fallbackSummary(method, apiPath),
        roles: info.roles, orgTypes: info.orgTypes,
        body: method === "GET" || method === "DELETE" ? null : schemaFor(source, slice),
        query: queryDef,
        queryParams: [...new Set([...slice.matchAll(/searchParams\.get\("(\w+)"\)/g)].map((m) => m[1]))],
        pathParams: [...apiPath.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
        success: successAt >= 0 ? squash(balanced(slice, slice.indexOf("(", successAt)).slice(1).replace(/,\s*ctx\.requestId\s*$/, ""), 420) : null,
        errors: errorsFor(source, slice, portal, method, auth),
        pagination: slice.includes("paginate(") ? "Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`." : /resources\/\{resource\}$/.test(apiPath) && method === "GET" ? "Offset: `page` (max 200) and `pageSize` (10, 25, 50, 100)." : "—",
        idempotency: slice.includes("requireIdempotencyKey(") ? "`Idempotency-Key` header required." : "—",
        rateLimits: rateLimitsFor(source, slice, method, auth),
        sideEffects: sideEffects(source, slice),
      });
    }
  }
  return routes.sort((a, b) => a.path.localeCompare(b.path) || METHODS.indexOf(a.method) - METHODS.indexOf(b.method));
}
