import Module from "node:module";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { scanRoutes, type RouteInfo } from "./route-scan";

// The registry modules are `server-only`; stub that marker so this script can read their metadata.
const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  return request === "server-only" ? {} : originalLoad.call(this, request, ...rest);
};

const jobSchedules: Record<string, string> = {
  "check-in-scheduler": "every 5 minutes", "process-notification-outbox": "every minute", "process-device-events": "every minute", "process-emergency-escalations": "every 5 minutes",
  "reconcile-payments": "every 15 minutes", "expire-sessions-and-tokens": "hourly", "purge-expired-data": "daily 03:00 UTC",
};

const portalOrder: [string, (r: RouteInfo) => boolean][] = [
  ["HumanSafety Mobile App: User / Family", (r) => r.portal === "user"],
  ["HumanSafety Mobile App: Organization Staff", (r) => r.portal === "org"],
  ["Public Website", (r) => r.portal === "public"],
  ["Admin Console", (r) => r.portal === "admin"],
  ["Internal webhooks and scheduled jobs", (r) => r.portal === "system"],
];

function endpointBlock(r: RouteInfo) {
  const lines: string[] = [`#### \`${r.method} ${r.path}\``, "", r.summary, ""];
  const client = r.portal === "org"
    ? r.orgTypes.length ? `Organization clients: ${r.orgTypes.join(", ")} only` : "Organization clients: hospital, ambulance, police / help desk"
    : { user: "Mobile client: user / family", public: "Public website", admin: "Admin Console", system: "Internal", org: "" }[r.portal];
  lines.push(`- **Client:** ${client}`);
  lines.push(`- **Auth:** ${r.auth}${r.roles.length ? `; ${r.roles.join(", ")}` : r.portal === "admin" && r.auth === "Staff" ? "; permission per resource or action (see Admin Console resources)" : ""}`);
  if (r.pathParams.length) lines.push(`- **Path parameters:** ${r.pathParams.map((p) => `\`${p}\``).join(", ")}${r.pathParams.includes("resource") ? " (see resource list)" : ""}`);
  if (r.queryParams.length) lines.push(`- **Query parameters:** ${r.queryParams.map((p) => `\`${p}\``).join(", ")}`);
  if (r.pagination !== "—") lines.push(`- **Pagination:** ${r.pagination}`);
  if (r.idempotency !== "—") lines.push(`- **Idempotency:** ${r.idempotency}`);
  if (r.rateLimits.length) lines.push(`- **Rate limit:** ${r.rateLimits.join("; ")}`);
  if (r.sideEffects.length) lines.push(`- **Side effects:** ${r.sideEffects.join(" ")}`);
  if (r.errors.length) lines.push(`- **Errors:** ${r.errors.map((e) => `\`${e}\``).join(", ")}`);
  if (r.body) lines.push("- **Request body (Zod):**", "", "  ```ts", `  ${r.body}`, "  ```");
  if (r.query) lines.push("- **Query (Zod):**", "", "  ```ts", `  ${r.query}`, "  ```");
  if (r.success) lines.push("- **Success `data`:**", "", "  ```ts", `  ${r.success}`, "  ```");
  lines.push(`- **Source:** \`${r.file}\``, "");
  return lines.join("\n");
}

async function main() {
  const { permissions, rolePermissions, roleTemplates } = await import("../src/server/authorization/permissions");
  const { resources } = await import("../src/server/admin/resources");
  const routes = scanRoutes();

  let out = `# HumanSafety API

Generated from the route handlers by \`npm run docs:api\`. A test fails when a route exists that is not listed here, so this file cannot silently drift. Every statement about validation, errors, rate limits and side effects below is read from the source of that route.

## 1. Version, base URL and environment

- **Version:** \`v1\`. All endpoints live under \`/api/v1\`.
- **Base URL:** the deployment's \`NEXT_PUBLIC_APP_URL\` (HTTPS in production), for example \`https://app.example.com/api/v1\`.
- **Runtime:** Next.js App Router Route Handlers on Vercel (Node.js). Scheduled jobs are invoked by Vercel Cron with \`GET\`.
- **Data:** MongoDB. Run \`npm run migrate\` on each deployment to create and reconcile indexes (production connections do not auto-build them).
- **Providers** (SMS, email, push, payments, AI, rate limiting) are configured by environment variables; an unconfigured provider answers \`503\` or is disabled. It never fakes success. Status is visible in Admin > Integrations.

## 2. Authentication and authorization

| Scheme | Used by | How it works |
|---|---|---|
| **User access token** | Mobile client (user / family and organization operators) | \`Authorization: Bearer <accessToken>\`. Token lives 15 minutes. \`POST /auth/login\` or \`/auth/register\` returns it with a single-use \`refreshToken\` (30 days). \`POST /auth/token/refresh\` rotates both. Replaying a used refresh token revokes that device's whole session family. |
| **Organization member** | Hospital, ambulance, police / help-desk clients | A user token plus an active \`OrganizationMember\` link to a **verified** organization, created by Admin staff. Roles: \`admin\`, \`operator\`. Unknown and foreign organizations both return \`404\`. |
| **Staff session** | Admin Console | HTTP-only cookie after email + password and MFA where required. All mutations must come from the app's own origin. |
| **Cron secret** | \`/jobs/*\` | \`Authorization: Bearer $CRON_SECRET\`, compared in constant time. |
| **Provider signature** | \`/webhooks/*\` | Verified on the exact raw bytes; see section 7. |
| **Public** | Public website endpoints | No credentials. Rate limited and Origin checked. |

**Admin roles** (exactly four) and their permissions. A staff member may also hold extra permissions granted individually.

| Role | Permissions |
|---|---|
${roleTemplates.map((role) => `| ${role} | ${role === "Administrator" ? `all ${permissions.length} permissions` : rolePermissions[role].map((p) => `\`${p}\``).join(", ")} |`).join("\n")}

Default is deny: an action that needs a permission the role lacks returns \`403 FORBIDDEN\`.

Admin list filters also expose a small number of documented, validated queue presets: \`organization-requests?state=open\` includes submitted/queued/delivered/acknowledged/accepted/in-progress; \`incidents?status=open\` includes non-terminal review states; \`support-tickets?status=open\` includes open and assigned tickets. Support can additionally use \`unassigned=true\`. These presets are translated to explicit server-side \`$in\` / null filters; arbitrary values are rejected.

## 3. Portal and client index

| Portal / client | Endpoints | Notes |
|---|---|---|
${portalOrder.map(([title, match]) => `| ${title} | ${routes.filter(match).length} | ${title.startsWith("HumanSafety Mobile App: User") ? "Account, devices, privacy, family, trusted contacts, emergencies, check-ins, location, support, billing, AI." : title.startsWith("HumanSafety Mobile App: Organization") ? "Profile, availability, case queue and actions, operator status." : title.startsWith("Public") ? "Content, forms, pricing, health." : title.startsWith("Admin") ? "One resource engine plus settings, staff and auth." : "Cron and provider callbacks."} |`).join("\n")}

**Organization clients by type** (all use \`/org/{organizationId}/…\`; the type is the organization's operational type):

${(["hospital", "ambulance", "police"] as const).map((type) => {
    const mine = routes.filter((r) => r.portal === "org" && (!r.orgTypes.length || r.orgTypes.includes(type)));
    const note = type === "hospital" ? "Capacity (beds, ICU, emergency bays) is set through \`PUT …/availability\`." : type === "ambulance" ? "Adds operator status and live position (\`me/status\`, \`me/location\`). Position is shown to a requester only while that operator works the requester's accepted case." : "Police / help-desk alerts arrive as cases in the same queue; \`officersOnDuty\` is set through \`PUT …/availability\`.";
    return `- **${type === "police" ? "Police / Help Desk" : type[0].toUpperCase() + type.slice(1)}:** ${mine.map((r) => `\`${r.method} ${r.path.replace("/api/v1", "")}\``).join(", ")}. ${note}`;
  }).join("\n")}

User-side endpoints used to reach organizations: \`GET /organizations/nearby\`, \`GET /organizations/{organizationId}\`, \`POST|GET /organization-requests\`, \`GET /organization-requests/{requestId}\`, \`POST /organization-requests/{requestId}/cancel\`. \`GET /org/memberships\` tells a client which organizations (and which type) the signed-in person operates for.

## 4. Conventions

- **Envelope.** Success: \`{ "success": true, "data": …, "meta": { "requestId", "timestamp" } }\`. Failure: \`{ "success": false, "error": { "code", "message", "details": [] }, "meta": … }\`. \`details\` lists \`{ path, message }\` for validation errors; it never echoes submitted values.
- **Status codes.** \`400\` malformed request or missing idempotency key, \`401\` not authenticated, \`403\` not allowed (also consent missing or Origin not allowed), \`404\` not found (also returned when you lack access, so existence is not revealed), \`409\` wrong state or conflict, \`410\` expired, \`422\` validation failed, \`429\` rate limited, \`500\` unexpected (no internals leaked), \`502/503\` provider problem or not configured.
- **Pagination.** User and organization lists use keyset pagination (\`limit\` 1-100, default 25; \`cursor\` from \`nextCursor\`, newest first). Admin lists use \`page\` (max 200) and \`pageSize\` (10, 25, 50, 100) with a total.
- **Idempotency.** Emergency creation, device events and organization requests require an \`Idempotency-Key\` header (8-128 characters of \`A-Za-z0-9._:-\`). A repeated key returns the original result; reusing it for different content is \`409\`.
- **Identifiers** are 24-character hex strings. A malformed identifier is \`404\`, never \`500\`.
- **Empty body.** An endpoint whose body fields are all optional accepts an empty body.
- **Time** is ISO 8601 UTC.

## 5. Rate limits and security-sensitive constraints

- **Rate limits** use a 60-second sliding window in Redis (Upstash). In production, if the limiter is unavailable the request is **refused** (fail closed). Per-endpoint limits are listed below; user writes default to 120/min and staff writes to 60/min.
- **Sign-in:** 20/min per IP and 6/min per phone for users; 5/min per IP and 8/min per email for staff, with identical errors for unknown and wrong credentials and a constant-time decoy check.
- **CSRF:** every mutation carrying browser cookies must have the app's own \`Origin\` (enforced globally in \`src/proxy.ts\`). Bearer-token and webhook callers are unaffected.
- **Location:** shares are limited to 24 hours in total, recipients must be active trusted contacts who consented, "approximate" shares are rounded to roughly 1 km, and each recipient read is written to an access log the owner can read.
- **Medical details and personal data** are shared with an organization only after it accepts a case, only within the scope the requester chose, and only with recorded consent; each read of medical details is audited.
- **Secrets** (password hashes, token hashes, encrypted phone numbers and push tokens) are never returned by any endpoint. A test scans every route for this.
- **Safety wording:** HumanSafety does not dispatch emergency services. A request to an organization is a platform request the organization may decline or never see; "queued" or "sent" never means "delivered" or "seen".

## 6. Endpoints
`;
  for (const [title, match] of portalOrder) {
    const list = routes.filter(match);
    if (!list.length) continue;
    out += `\n### ${title}\n\n`;
    if (title.startsWith("Admin")) out += "The Admin Console resource engine is documented in section 6.1; its list of resources and actions follows the endpoint reference.\n\n";
    out += list.map(endpointBlock).join("\n");
  }

  out += `\n### 6.1 Admin Console workspaces and privacy model\n\nThe Admin Console is one application and one login with exactly four role templates: Administrator, Support, Organization Reviewer and Moderator. It is not four separate portals. The Administrator dashboard is organization-first: application review, applicant updates, verified organizations, operators and open organization requests appear before other operational metrics.\n\n- **Administrator:** full platform administration, including people, organizations, safety operations, communication, billing, staff, audit, security, integrations and settings.\n- **Support:** masked user lookup, support tickets and contact inbox. No family/trusted-contact details, exact location, emergency case content, billing or staff management by default.\n- **Organization Reviewer:** organization applications, verified organizations, operators and organization requests.\n  - **Moderator:** incident and peer-support reports and moderation/appeals only. No general user, family, billing, emergency or location access by default.\n\nFamilies and trusted contacts are not separate Admin resources. They are shown inside the authorized Administrator User detail as membership/invitation and consent metadata. Device/session, privacy-consent and subscription sections are permission-gated. The Admin Console never shows user location coordinates or continuous location history. Emergency event views show category, state, timestamps and recipient delivery metadata—not the user-provided emergency note or location snapshot. Organization request views show requested data-scope labels and state/timing only, not user coordinates or medical detail.\n\nOne engine serves every resource: \`GET /admin/resources/{resource}\` (list, filters, pagination), \`GET …/{id}\` (detail with history), \`PATCH …/{id}\` (edit where allowed), \`POST …/{resource}\` (create where allowed), \`POST …/{id}/actions/{action}\` (audited state transitions) and \`GET …/export\` (CSV, capped at 5,000 rows, formula-safe, audited). Every action checks the staff permission, the record's current state (atomically) and requires a reason of at least 5 characters when destructive.\n\n`;
  const rolesWith = (permission: string) => roleTemplates.filter((role) => role === "Administrator" || (rolePermissions[role] as string[]).includes(permission)).join(", ");
  for (const def of Object.values(resources)) {
    out += `#### \`${def.key}\`: ${def.title}\n\n- **Read:** \`${def.permission}\` (${rolesWith(def.permission)})\n`;
    if (def.filters.length) out += `- **Filters:** ${def.filters.map((f) => `\`${f.key}\`${f.options ? ` (${f.options.join(" | ")})` : ` (${f.kind})`}`).join(", ")}\n`;
    out += `- **Sort:** ${def.sortable.map((s) => `\`${s}\``).join(", ")}; default \`${def.defaultSort}\` descending\n`;
    if (def.create) out += `- **Create:** \`${def.create.permission}\`\n`;
    if (def.update) out += `- **Edit:** \`${def.update.permission}\`\n`;
    if (def.exportPermission) out += `- **Export CSV:** \`${def.exportPermission}\`\n`;
    if (def.actions?.length) {
      out += "- **Actions:**\n";
      for (const a of def.actions) out += `  - \`${a.key}\` (\`${a.permission}\`${a.from ? `; from ${a.from.map((s) => `\`${String(s)}\``).join(", ")}` : ""}; reason ${a.reason}${a.tone === "danger" ? "; destructive" : ""}): ${a.description}\n`;
    }
    out += "\n";
  }

  out += `## 7. Webhooks and scheduled jobs

**Razorpay** (\`POST /webhooks/razorpay\`): signature is \`HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)\` in \`x-razorpay-signature\`, compared in constant time against the exact raw bytes before the body is parsed. Razorpay sends no timestamp, so replay safety comes from event de-duplication: the \`x-razorpay-event-id\` (or a hash of the payload) is stored, an already-processed event returns \`{ deduplicated: true }\` and changes nothing, and a half-processed event is retried. Capture, refund and subscription events update payments and entitlements; browser "success" alone never grants VIP.

**Twilio SMS status** (\`POST /webhooks/sms/{provider}\`): \`x-twilio-signature\` is validated over the full URL and sorted form parameters. **Resend email events** (\`POST /webhooks/email/{provider}\`): Svix headers \`svix-id\`, \`svix-timestamp\`, \`svix-signature\`; the signed content is \`id.timestamp.rawBody\` and stale timestamps are rejected. Provider status moves a notification to \`provider-delivered\` or \`failed\`; only these webhooks can set a delivered state.

**Scheduled jobs** are \`GET\` (a manual \`POST\` is also accepted) with the cron secret. Each job runs under a lock, so an overlapping invocation answers \`{ skipped: "already-running" }\`. Start, finish, status and error name are recorded per job. Jobs are idempotent and bounded.

| Job | Schedule |
|---|---|
${Object.entries(jobSchedules).map(([job, schedule]) => `| \`/api/v1/jobs/${job}\` | ${schedule} |`).join("\n")}

## 8. Examples

Values are fictional. Phone numbers and identifiers are placeholders.

**Sign in**

\`\`\`http
POST /api/v1/auth/login
Content-Type: application/json

{ "phone": "+910000000001", "password": "••••••••", "device": { "installationId": "inst-7f3a91c2", "platform": "android", "label": "Pixel 8", "appVersion": "1.0.0" } }
\`\`\`
\`\`\`json
{ "success": true, "data": { "user": { "id": "665f0c0a1b2c3d4e5f607181", "displayName": "Asha", "phone": "+910000000001" }, "deviceId": "665f0c0a1b2c3d4e5f607182", "accessToken": "<token>", "tokenType": "Bearer", "expiresInSeconds": 900, "refreshToken": "<token>", "refreshExpiresInSeconds": 2592000 }, "meta": { "requestId": "req_…", "timestamp": "2026-01-01T00:00:00.000Z" } }
\`\`\`

**Refresh** \`POST /auth/token/refresh\` with \`{ "refreshToken": "<token>" }\` returns a new pair. Sending the old token again returns \`401 REFRESH_TOKEN_REUSED\` and ends that device's session.

**Create an emergency**

\`\`\`http
POST /api/v1/emergencies
Authorization: Bearer <accessToken>
Idempotency-Key: 8f1d2c64-3b0e-4f7a-9c11-5d2e7a6b9f10

{ "category": "personal-safety", "note": "Followed on my way home", "locationSnapshot": { "lat": 28.61, "lng": 77.2, "accuracy": 25 } }
\`\`\`
\`\`\`json
{ "success": true, "data": { "id": "665f0c0a1b2c3d4e5f607190", "state": "active", "recipientCount": 2, "deliveryStatus": "queued-not-yet-delivered" } }
\`\`\`

**Start a location share** \`POST /location-shares\` with \`{ "purpose": "Walking home", "recipientIds": ["665f0c0a1b2c3d4e5f607183"], "consentVersion": "2026-01", "precision": "approximate", "expiresInMinutes": 60 }\`. A recipient who is not an active, consenting trusted contact returns \`422 RECIPIENT_NOT_ALLOWED\`.

**Ask an organization for help** \`POST /organization-requests\` (with \`Idempotency-Key\`) and \`{ "organizationId": "665f0c0a1b2c3d4e5f607195", "dataScope": ["identity", "location"], "location": { "lat": 28.61, "lng": 77.2 }, "note": "Need transport to the clinic" }\` returns \`{ "id": "…", "state": "submitted", "disclaimer": "HumanSafety requests are not emergency-service dispatch…" }\`.

**Organization accepts a case** \`POST /org/{organizationId}/cases/{caseId}/actions/accept\` with \`{ "messageToRequester": "We are preparing a vehicle" }\` returns \`{ "id": "…", "state": "accepted" }\`. A second operator trying to accept returns \`409 ALREADY_ASSIGNED\`.

**Device event** \`POST /device-events\` (with \`Idempotency-Key\`) and \`{ "type": "crash-suspected", "occurredAt": "2026-01-01T10:00:00.000Z", "confidence": 0.82, "summary": { "peakG": 7.4 } }\` returns \`{ "state": "received", "action": "ask-user-to-confirm" }\`. No emergency exists until the person calls \`POST /device-events/{eventId}/confirm\`.

**Error**

\`\`\`json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Use an international phone number, e.g. +919876543210.", "details": [ { "path": "phone", "message": "Use an international phone number, e.g. +919876543210." } ] }, "meta": { "requestId": "req_…", "timestamp": "2026-01-01T00:00:00.000Z" } }
\`\`\`

## 9. Route-to-source mapping

| Endpoint | Source file |
|---|---|
${routes.map((r) => `| \`${r.method} ${r.path}\` | \`${r.file}\` |`).join("\n")}
`;
  writeFileSync(path.resolve(__dirname, "../../docs/API.md"), out);
  console.log(`Wrote docs/API.md with ${routes.length} endpoints and ${Object.keys(resources).length} admin resources.`);
}

main().catch((error) => { console.error(error); process.exit(1); });
