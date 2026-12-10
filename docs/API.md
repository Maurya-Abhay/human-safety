# HumanSafety API Reference

The backend API reference is generated from the route handlers via `npm run docs:api` and kept in sync by contract tests so routes do not silently drift from the source[cite: 3, 4]. Validation rules, status codes, rate limits, and side effects reflect the route implementations[cite: 3].

> **Safety Notice:** HumanSafety is **not** an emergency-dispatch service. Organization requests create platform cases for review, and delivery states (`queued`, `sent`, `provider-delivered`) never mean guaranteed rescue or dispatch[cite: 1, 3, 7].

---

## 1. Version, Base URL, and Runtime

* **Version & Prefix:** Version `v1` under `/api/v1`[cite: 3].
* **Base URL:** Deployment's `NEXT_PUBLIC_APP_URL` (HTTPS in production, e.g., `https://app.example.com/api/v1`)[cite: 3].
* **Runtime & Hosting:** Next.js App Router Route Handlers on Vercel (Node.js), with scheduled jobs triggered via `GET` (and manual `POST`)[cite: 3, 7].
* **Database & Migrations:** MongoDB; run `npm run migrate` on deployments to create and reconcile indexes (production connections do not auto-build stale indexes)[cite: 1, 3, 6].
* **External Providers:** SMS, email, push, payments, AI, and rate limiting depend on environment configuration; unconfigured providers return `503` or stay disabled rather than faking success, and live status is visible in Admin > Integrations[cite: 3].

---

## 2. Authentication and Authorization

| Scheme | Target Client / Caller | Mechanism & Rules |
|---|---|---|
| **User Bearer Token** | Mobile app (User / Family & Organization operators) | `Authorization: Bearer <accessToken>` (15-minute lifetime) with a single-use rotating `refreshToken` (30-day lifetime). Refresh rotates both tokens; replaying an already-used refresh token revokes that device's entire session family. |
| **Organization Member** | Hospital, Ambulance, Police / Help-Desk clients | Authenticated user token plus an active `OrganizationMember` link (`admin` or `operator`) to a **verified** organization. Unknown or unauthorized organizations return `404`. |
| **Staff Session** | Admin Console | HTTP-only cookie after email + password (and MFA where required), with browser mutations restricted to allowed origins. |
| **Cron Secret** | `/api/v1/jobs/*` | `Authorization: Bearer $CRON_SECRET` verified in constant time. |
| **Provider Signature** | `/api/v1/webhooks/*` | Signature verified against raw bytes or provider headers before state updates. |
| **Public** | Public website endpoints | No credentials required; rate-limited and origin-checked on mutations. |[cite: 2, 3, 7]

### Admin Console Roles (Default-Deny)

There are four Admin role templates (plus optional individual permission grants where supported):

* **Administrator:** Full access across all 34 permissions[cite: 3].
* **Support:** `dashboard.read`, `users.read`, `support.read`, `support.write`, `contact-messages.read`, `contact-messages.write`[cite: 3].
* **Organization Reviewer:** `dashboard.read`, `organizations.read`, `organizations.review`, `organization-requests.read`[cite: 3].
* **Moderator:** `dashboard.read`, `incidents.read`, `incidents.moderate`[cite: 3].

Missing a required permission returns `403 FORBIDDEN`[cite: 3]. Documented queue presets (`organization-requests?state=open`, `incidents?status=open`, `support-tickets?status=open`, and `unassigned=true` for Support) map to explicit server-side filters and reject arbitrary values[cite: 3].

---

## 3. Portal and Client Surface Overview

* **HumanSafety Mobile App — User / Family (157 endpoints):** Auth, devices, privacy/consents/exports, trusted contacts, family groups/locations/journeys/safe places, emergencies/SOS, check-ins, device crash/fall events, location shares, organization requests, peer support, notifications, support/incidents, billing, and AI assistant[cite: 3, 4].
* **HumanSafety Mobile App — Organization Staff (14 endpoints):** Organization memberships and applications, service profile, availability/capacity, case queue and state actions (`acknowledge`, `accept`, `decline`, `start`, `complete`, `release`), case updates/ETAs, operator status, and ambulance location updates[cite: 3].
* **Public Website (20 endpoints):** App config, FAQ, pricing, maintenance, app release info, contact submissions, organization categories/applications/status checks, public emergency directory and reports, OpenStreetMap places/geocoding, short-lived emergency share links, trusted-contact email invite endpoints, and health checks[cite: 3, 4, 10].
* **Admin Console (36 endpoints):** Shared resource engine (`resources`, `export`, `actions`), staff management, permissions/MFA/sessions, system settings and revert, announcements and staff inbox, staff profile/password/sessions, attachments, and ticket messages[cite: 3].
* **Internal Webhooks & Scheduled Jobs (18 endpoints):** 7 scheduled jobs (`GET`/`POST`) and provider webhooks (`razorpay`, `sms/{provider}`, `voice/{provider}`, `email/{provider}`)[cite: 3, 7].

### Organization Types Under `/api/v1/org/{organizationId}/...`

* **Hospital:** Manage availability and capacity (beds, ICU, emergency bays), view/work cases, post updates/ETAs, manage members/profile, and view applications/memberships[cite: 3].
* **Ambulance:** Includes hospital case/availability workflows plus operator status (`me/status`) and live unit position (`me/location`), shown to a requester only while that operator is working their accepted case[cite: 3].
* **Police / Help Desk:** Receives alerts in the same case queue and sets `officersOnDuty` through `PUT /org/{organizationId}/availability`[cite: 3].

---

## 4. API Conventions and Error Handling

* **Response Envelope:**
  * Success: `{ "success": true, "data": ..., "meta": { "requestId", "timestamp" } }`[cite: 3].
  * Failure: `{ "success": false, "error": { "code", "message", "details": [] }, "meta": { "requestId", "timestamp" } }`, where `details` lists `{ path, message }` without echoing submitted values[cite: 3].
* **HTTP Status Codes:** `400` (malformed request or missing idempotency key), `401` (unauthenticated), `403` (forbidden, missing consent, or disallowed origin), `404` (not found or access denied without leaking existence), `409` (state conflict or idempotency mismatch), `410` (expired), `422` (validation error), `429` (rate limited), `500` (unexpected error without internal leaks), and `502`/`503` (provider error or unconfigured service)[cite: 3].
* **Pagination:** User and organization lists use keyset pagination (`limit` 1–100, default 25; `cursor` / `nextCursor`, newest first); Admin lists use offset pagination (`page` up to 200; `pageSize` in `10, 25, 50, 100`) with a total count[cite: 3].
* **Idempotency:** Emergency creation, device events, and organization requests require an `Idempotency-Key` header (8–128 chars of `A-Za-z0-9._:-`); reusing a key with different content returns `409`[cite: 3].
* **IDs & Timestamps:** Identifiers are 24-character hex strings (invalid IDs return `404`, not `500`), and timestamps use ISO 8601 UTC[cite: 3].

---

## 5. Rate Limits, Consent, and Data Minimization

* **Sliding-Window Rate Limits:** Enforced on a 60-second window via Upstash Redis; in production, requests fail closed if the rate limiter is unavailable[cite: 3]. Default write limits are `120/min` for users and `60/min` for staff unless an endpoint specifies a tighter limit[cite: 3].
* **Sign-In Protection:** User login enforces `20/min` per IP and `6/min` per phone; staff login enforces `5/min` per IP and `8/min` per email, with identical error responses for unknown/invalid credentials and constant-time decoy verification[cite: 3].
* **CSRF / Origin Enforcement:** Browser cookie mutations must match an allowed `Origin` (enforced globally in `src/proxy.ts`), while Bearer-token and webhook callers are unaffected[cite: 3].
* **Location & Medical Boundaries:** Location shares are time-capped (24h standard / 72h VIP), require active consenting trusted contacts, round `approximate` coordinates to ~1 km, and log recipient reads for the owner[cite: 3]. Medical details are shared with an organization only after case acceptance, within user-selected scopes, and with recorded consent and audit logging[cite: 3].
* **Strict Redaction:** Password hashes, token hashes, encrypted phone numbers, and push tokens are never returned[cite: 3]. Admin views omit user location coordinates, continuous location history, and free-text emergency notes[cite: 2, 3].

---

## 6. Endpoint Groups

### A. User / Family Mobile Endpoints
* **Auth & MFA (`/api/v1/auth/*`):** `login`, `register`, `logout-all`, `session`, `token/refresh`, `otp/request`, `otp/verify`, `password/forgot`, `password/reset`, `mfa/setup`, `mfa/verify-setup`, `mfa/disable`, `mfa/recovery`[cite: 3].
* **Profile, Devices & Privacy (`/api/v1/profile/*`, `/api/v1/devices/*`, `/api/v1/privacy/*`):** Profile read/update, avatar upload/read, email verification, encrypted emergency details, entitlements, device list/update/remove, encrypted push-token registration/revocation, consent state/history, and privacy export/deletion requests[cite: 3].
* **Emergencies, SOS Preferences & Device Events (`/api/v1/emergencies/*`, `/api/v1/sos-preferences`, `/api/v1/device-events/*`):** Emergency create/list/detail (`current` supported)/cancel/resolve/updates/test, recipient list/acknowledge, email resend, incoming alerts, SOS preferences, and crash/fall event create/confirm/dismiss/auto-confirm[cite: 3].
* **Trusted Contacts & Location Shares (`/api/v1/trusted-contacts/*`, `/api/v1/location-shares/*`):** Contact invite/accept/activate/decline/leave/remove, voice-consent updates, incoming invites, time-limited location shares, pause/resume/precision/extension updates, latest position reads, access logs, and incoming shares[cite: 3].
* **Family Safety & Check-Ins (`/api/v1/families/*`, `/api/v1/check-ins/*`):** Family create/rename/leave/ownership transfer, members/roles, invitations & single-use invite links, alert preferences, safe places, foreground journeys & updates, family location views, and scheduled check-ins (`create`, `update`, `cancel`, `complete`, `snooze`)[cite: 3, 7].
* **Organizations, Peer Support, Notifications, Support, Incidents & AI (`/api/v1/organizations/*`, `/api/v1/organization-requests/*`, `/api/v1/peer-support/*`, `/api/v1/notifications/*`, `/api/v1/notification-preferences`, `/api/v1/support/tickets/*`, `/api/v1/incidents/*`, `/api/v1/billing/*`, `/api/v1/ai/*`):** Nearby/detail org lookup, organization help requests & cancel, peer-support availability/matches/requests/blocks/reports, in-app notifications & preferences, support tickets & replies, incident reports & attachments, Razorpay orders/subscriptions/refunds, and safety AI conversations/messages/status[cite: 3, 4].

### B. Organization Staff Endpoints
* **Org Workspace & Queue (`/api/v1/org/{organizationId}/...`):** `availability`, `cases`, `cases/{caseId}`, `cases/{caseId}/actions/{action}`, `cases/{caseId}/updates`, `me/location`, `me/status`, `members`, and `profile` (`GET`/`PATCH`)[cite: 3].
* **Applications & Memberships (`/api/v1/org/...`):** `GET|POST /org/applications`, `POST /org/applications/{applicationId}/link`, and `GET /org/memberships`[cite: 3].

### C. Public Website Endpoints
* **Info, Config & Health (`/api/v1/billing/plans`, `/api/v1/health/live`, `/api/v1/health/ready`, `/api/v1/public/app-release`, `/api/v1/public/config`, `/api/v1/public/faq`, `/api/v1/public/maintenance`, `/api/v1/public/organization-categories`, `/api/v1/public/pricing`):** Public config, FAQ, pricing, plans, maintenance/release status, and live/ready health probes[cite: 3].
* **Directory, Places, Applications & Invites (`/api/v1/public/*`):** `POST /public/contact`, `GET /public/emergency-directory`, `POST /public/emergency-directory/reports`, `GET /public/emergency-places`, `GET /public/emergency/{token}`, `GET /public/geocode`, `POST /public/organization-applications`, `POST /public/organization-applications/{applicationId}/documents`, `POST /public/organization-applications/status`, and `GET|POST /public/trusted-contact-invite/{token}`[cite: 3].

### D. Admin Console Endpoints & Resource Engine
* **Dedicated Admin Routes:** `GET|POST /admin/notifications/announcements`, `GET|PATCH /admin/notifications/inbox`, `GET|PATCH /admin/profile`, `POST /admin/profile/password`, `GET|POST /admin/profile/sessions`, `DELETE /admin/profile/sessions/{sessionId}`, `GET /admin/attachments/{attachmentId}`, `GET /admin/settings`, `PUT /admin/settings/{key}`, `POST /admin/settings/{key}/revert`, `GET|POST /admin/staff`, `GET|PATCH /admin/staff/{staffId}`, `POST /admin/staff/{staffId}/mfa`, `PUT /admin/staff/{staffId}/permissions`, `POST /admin/staff/{staffId}/resend-invitation`, `POST /admin/staff/{staffId}/revoke-sessions`, `POST /admin/support/tickets/{ticketId}/messages`, plus `/auth/admin/*` (`login`, `logout`, `mfa/verify`, `password/first-change`, `password/forgot`, `password/reset`, `session`)[cite: 3].
* **Shared Resource Engine (`/api/v1/admin/resources/{resource}`):** Supports list (`GET`), create (`POST`), detail (`GET .../{id}`), update (`PATCH .../{id}`), audited state actions (`POST .../{id}/actions/{action}`), and formula-safe CSV export (`GET .../export`, capped at 5,000 rows) across `users`, `privacy-requests`, `staff`, `emergencies`, `check-ins`, `families`, `peer-support-requests`, `peer-supporters`, `peer-support-blocks`, `organizations`, `organization-members`, `directory-reports`, `organization-applications`, `organization-requests`, `incidents`, `peer-support-reports`, `notifications`, `notification-templates`, `ai-activity`, `plans`, `payments`, `subscriptions`, `refunds`, `support-tickets`, `contact-messages`, `audit-logs`, and `security-events`[cite: 3].

---

## 7. Webhooks and Scheduled Jobs

### Webhook Signature & Replay Rules
* **Razorpay (`POST /api/v1/webhooks/razorpay`):** Validates `HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)` in `x-razorpay-signature` in constant time against raw bytes before parsing, and deduplicates events via `x-razorpay-event-id` or payload hash[cite: 3].
* **Twilio SMS & Voice (`POST /api/v1/webhooks/sms/{provider}`, `POST /api/v1/webhooks/voice/{provider}`):** Validates `x-twilio-signature` across the full URL and sorted form parameters before reconciling delivery/call outcomes[cite: 3].
* **Resend Email (`POST /api/v1/webhooks/email/{provider}`):** Verifies Svix headers (`svix-id`, `svix-timestamp`, `svix-signature`) over `id.timestamp.rawBody` and rejects stale timestamps[cite: 3].

### Scheduled Jobs (`/api/v1/jobs/*`)

| Job Endpoint | Typical Schedule |
|---|---|
| `/api/v1/jobs/process-notification-outbox` | Every 1 minute |
| `/api/v1/jobs/process-device-events` | Every 1 minute |
| `/api/v1/jobs/check-in-scheduler` | Every 5 minutes |
| `/api/v1/jobs/process-emergency-escalations` | Every 5 minutes |
| `/api/v1/jobs/reconcile-payments` | Every 15 minutes |
| `/api/v1/jobs/expire-sessions-and-tokens` | Hourly |
| `/api/v1/jobs/purge-expired-data` | Daily at 03:00 UTC |[cite: 3, 7]

---

## 8. Request and Response Examples

### User Sign-In
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "phone": "+910000000001",
  "password": "••••••••",
  "device": {
    "installationId": "inst-7f3a91c2",
    "platform": "android",
    "label": "Pixel 8",
    "appVersion": "1.0.0"
  }
}

{
  "success": true,
  "data": {
    "user": { "id": "665f0c0a1b2c3d4e5f607181", "displayName": "Asha", "phone": "+910000000001" },
    "deviceId": "665f0c0a1b2c3d4e5f607182",
    "accessToken": "<token>",
    "tokenType": "Bearer",
    "expiresInSeconds": 900,
    "refreshToken": "<token>",
    "refreshExpiresInSeconds": 2592000
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-01-01T00:00:00.000Z" }
}
```[cite: 3]

### Create an Emergency (Idempotent)
```http
POST /api/v1/emergencies
Authorization: Bearer <accessToken>
Idempotency-Key: 8f1d2c64-3b0e-4f7a-9c11-5d2e7a6b9f10
Content-Type: application/json

{
  "category": "personal-safety",
  "note": "Followed on my way home",
  "locationSnapshot": { "lat": 28.61, "lng": 77.2, "accuracy": 25 }
}

{
  "success": true,
  "data": {
    "id": "665f0c0a1b2c3d4e5f607190",
    "state": "active",
    "recipientCount": 2,
    "deliveryStatus": "queued-not-yet-delivered"
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-01-01T00:00:00.000Z" }
}
```[cite: 3]

### Error Example
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Use an international phone number, e.g. +919876543210.",
    "details": [
      { "path": "phone", "message": "Use an international phone number, e.g. +919876543210." }
    ]
  },
  "meta": { "requestId": "req_...", "timestamp": "2026-01-01T00:00:00.000Z" }
}
```[cite: 3]

---

## 9. Route-to-Source Mapping

Every endpoint under `HumanSafety-Next/src/app/api/v1/` maps directly to its Next.js App Router `route.ts` file:

* Admin routes -> `HumanSafety-Next/src/app/api/v1/admin/.../route.ts` and `src/app/api/v1/auth/admin/.../route.ts`[cite: 3]
* User & family routes -> `HumanSafety-Next/src/app/api/v1/{ai,auth,billing,check-ins,device-events,devices,emergencies,families,incidents,location-shares,notification-preferences,notifications,organization-requests,organizations,peer-support,privacy,profile,sos-preferences,support,trusted-contacts}/.../route.ts`[cite: 3]
* Organization staff routes -> `HumanSafety-Next/src/app/api/v1/org/.../route.ts`[cite: 3]
* Public & health routes -> `HumanSafety-Next/src/app/api/v1/{health,public}/.../route.ts` (plus `/api/v1/billing/plans`)[cite: 3]
* Jobs & webhooks -> `HumanSafety-Next/src/app/api/v1/{jobs,webhooks}/.../route.ts`[cite: 3]
