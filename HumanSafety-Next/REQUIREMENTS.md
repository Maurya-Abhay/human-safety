# HumanSafety: Product and Engineering Requirements

This is the single source of truth for what HumanSafety must do. `STATUS.md` says how much of it is built; `API.md` is the generated contract. Every requirement has an ID so work, tests and reviews can point at it. **MUST** = launch blocker, **SHOULD** = expected, **MAY** = optional.

## 0. How to use this document

- A requirement is done only when its **Verify** line passes, not when code exists.
- If a requirement conflicts with another, safety and privacy win over convenience.
- Never claim something happened that a provider has not confirmed: "queued" is not "sent", "sent" is not "delivered", "delivered" is not "seen".

---

## 1. Product definition

HumanSafety is a personal-safety platform. A person can alert people they trust, share their location for a limited time, schedule safety check-ins, and ask verified nearby organizations (hospital, ambulance, police / help desk) for help. It has a public website, an Admin Console for staff, a backend API, and the Expo / React Native mobile application in `HumanSafety-Mobile/`.

**HumanSafety is not an emergency service.** It never calls police, ambulance or fire services, and must never imply that it does. Every place that could suggest otherwise carries the disclaimer in section 1.2.

### 1.1 Principles

1. **Safety first, honesty always.** Wording and status must match what actually happened.
2. **Consent is explicit, recorded and withdrawable.** Nothing is shared with a person or organization the user did not choose.
3. **Data minimization.** Collect and reveal the least needed, for the shortest time.
4. **Default deny.** Every endpoint and action checks who is asking and what state the record is in.
5. **No fake behavior.** If a provider is not configured, the feature says so; it never pretends to work.
6. **Everything privileged is audited** with who, what, when and why.

### 1.2 Mandatory disclaimer (verbatim meaning)

"HumanSafety does not dispatch emergency services. A request to an organization is a platform request that the organization may decline or never see. If someone is in danger, contact your local emergency number."

### 1.3 Actors

| Actor | Description |
|---|---|
| **User** | A person with an account (phone + password). Owns contacts, check-ins, shares, emergencies. |
| **Trusted contact** | Someone a user added. Registered (has the app) or external (phone only). Receives alerts only after consenting. |
| **Family owner / admin / member** | Roles inside a family group. Family membership never shares location automatically. |
| **Organization operator** | A user linked by staff to a verified organization. Roles `admin`, `operator`. Operates for hospital, ambulance or police / help desk. |
| **Staff** | Admin Console users with exactly four roles: Administrator, Support, Organization Reviewer, Moderator. |
| **Public visitor** | Reads the website, submits the contact form or an organization application. |
| **System** | Scheduled jobs and provider webhooks. |

### 1.4 Clients and repository scope

| Client | In this repository? |
|---|---|
| Backend API (`/api/v1`) | Yes |
| Public website | Yes |
| Admin Console (`/admin`) | Yes |
| HumanSafety mobile app (Expo / React Native) | Yes; one app with User / Family and Organization Staff workspaces, using `/api/v1` |
| **User web portal** | **Never.** End users do not get a web dashboard. |

---

## 2. Technology constraints

- **TypeScript only.** No JavaScript source files in the app (config files excepted).
- Next.js App Router, Route Handlers for the API, React Server Components where possible.
- MongoDB with Mongoose; indexes created by `npm run migrate` (not on cold start in production).
- Validation with Zod at every boundary. Identifiers are 24-char hex; malformed ones are `404`.
- Hosting on Vercel; scheduled work by Vercel Cron (`GET`), secured with `CRON_SECRET`.
- Providers behind adapters, each with a `disabled` mode: Upstash Redis (rate limiting), Twilio (SMS), Resend (email), FCM HTTP v1 (push), Razorpay (payments), an OpenAI-compatible model (AI assistant).
- Backend tests with Vitest and browser tests with Playwright; the Expo app has its own Jest test suite. Extend and run the relevant suites as features change. ESLint clean, `tsc --noEmit` clean, `next build` clean.
- No secrets in the repository. `.env.example` lists every variable with no values.

---

## 3. Functional requirements

### 3.1 Authentication and sessions (AUTH)

- **AUTH-1 MUST** Registration: OTP to a phone number, verify to get a short-lived proof, then register with name and password. Proofs are single use.
- **AUTH-2 MUST** Login with phone + password and a `device` object. Response: 15-minute access token and single-use 30-day refresh token.
- **AUTH-3 MUST** Refresh rotates both tokens. Replaying a used refresh token revokes that device's entire session family and records a security event.
- **AUTH-4 MUST** Devices: list, update metadata, revoke one, sign out everywhere. Revoking ends access sessions, refresh tokens and the push token.
- **AUTH-5 MUST** Password reset by OTP proof; resetting signs the person out everywhere.
- **AUTH-6 MUST** Sign-in is rate limited per IP and per phone, returns identical errors for unknown and wrong credentials, and does equal work for both (no timing oracle).
- **AUTH-7 MUST** Staff sign-in: email + password, then TOTP MFA (required by default), recovery codes, reset by another Administrator, idle and absolute session limits.
- **AUTH-8 SHOULD** Email can be added and verified by a code.
- **Verify:** unit tests for rotation/reuse logic; integration test that replay revokes the family; security test that error text and timing do not differ for unknown phone.

### 3.2 Privacy, consent and personal data (PRIV)

- **PRIV-1 MUST** Consent ledger, append-only: types `terms`, `privacy-policy`, `location-sharing`, `emergency-contact-alerts`, `device-events`, `medical-details-sharing`, `ai-assistant`. Latest entry wins; withdrawal is a new row.
- **PRIV-2 MUST** Data export: user requests, re-enters password, downloads JSON of their own data (no other people's phone numbers, no secrets). Available 7 days; at most 3 per day; each download audited.
- **PRIV-3 MUST** Account deletion: user requests (password required); staff review for retention and legal holds; deletion is refused while an emergency is active or a refund is open; approval anonymizes the profile and credentials and signs the person out everywhere.
- **PRIV-4 MUST** Emergency medical details (blood group, allergies, conditions, medications, notes) are optional, stored encrypted, and shared with an organization only if the user enabled sharing, recorded consent, chose the `medical-details` scope for that request, and the organization has accepted the case. Every read is audited.
- **PRIV-5 MUST** Retention is defined and enforced (section 6.3).
- **PRIV-6 SHOULD** Deletion also defines what happens to records that mention the person (contacts' lists, tickets, audit entries).
- **Verify:** tests that export excludes secrets; that deletion is refused with an active emergency; that medical details are withheld before acceptance, without consent, or without scope.

### 3.3 Family (FAM)

- **FAM-1 MUST** Create a family (max 5 owned), rename, view members and roles.
- **FAM-2 MUST** Invite by phone (E.164). Invitations expire in 7 days, can be revoked, are de-duplicated, capped at 20 pending, and cannot target self or existing members.
- **FAM-3 MUST** Accept/decline is claimed atomically; double taps cannot create two memberships.
- **FAM-4 MUST** Roles: owner, admin, member. Owner removes anyone; admin removes members only; owner cannot be removed or leave without transferring ownership (password required).
- **FAM-5 MUST** Family membership alone never shares location or alerts.
- **Verify:** tests for each role/permission pair and the race on accept.

### 3.4 Trusted contacts (CON)

- **CON-1 MUST** Add a contact by name and phone (E.164), max 10, no duplicates, not yourself. Registered people get an in-app request; others an SMS invite when SMS is configured.
- **CON-2 MUST** A contact becomes active only after they accept (registered) or the owner records that they agreed (external, audited with a reason).
- **CON-3 MUST** Owner can edit or remove at any time; a contact can decline or leave. Removal withdraws consent immediately and excludes them from future alerts and shares.
- **CON-4 MUST** A registered contact can list incoming requests.
- **CON-5 MUST** Contact phone numbers are stored encrypted and never returned by any API or shown in the Admin Console.
- **Verify:** test that a removed contact receives nothing and cannot read a location share.

### 3.5 Emergencies (EMG)

- **EMG-1 MUST** Create an emergency with category, optional note and location snapshot. Requires an `Idempotency-Key`; repeating it returns the original; reusing it for different content is `409`.
- **EMG-2 MUST** Alerts go only to active, consenting trusted contacts. Registered contacts get in-app (and push when configured); external contacts get SMS when configured. Response reports `queued-not-yet-delivered` or `no-consenting-trusted-contacts`, never "sent".
- **EMG-3 MUST** A registered contact can respond `seen`, `safe`, or `needs-help`; only that exact recipient may; the owner is notified and sees the response.
- **EMG-4 MUST** Owner can cancel. Everyone who was actually alerted is told it was cancelled; unsent alerts are cancelled.
- **EMG-5 MUST** Escalation: after a configurable delay (default 5 min), unacknowledged emergencies are followed up (max 2 levels). Registered contacts are followed up in-app even when SMS is off. If no one has acknowledged, the **owner** is told plainly that no contact has responded and to call the local emergency number.
- **EMG-6 MUST** Owner can read the current and past events with each recipient's delivery and response state.
- **EMG-7 SHOULD** Owner can mark an emergency resolved (distinct from cancelled).
- **EMG-8 MUST NOT** Create an emergency from device telemetry unless the person confirmed it, or pre-approved an automatic alert (`auto-sos` consent) and the countdown they were shown ran out unanswered (see 3.8).
- **EMG-9 MUST** When an SOS is created, the nearest verified organization of each type among those the person pre-approved (`organization-auto-share` consent, SOS settings allow-list, radius, per-organization data scope) receives a request (`source: sos-auto`). Nothing goes to an organization that is not on the list. It is a request for the team to review, not emergency-service dispatch. Cancelling or resolving the SOS closes those requests.
- **EMG-10 MUST** While an SOS is active the app posts its latest position (`POST /emergencies/{id}/updates`); alerted registered contacts and organizations granted the `location` scope read it. Only the latest position is stored.
- **EMG-11 MUST** Alert SMS/push is sent immediately after the SOS is created (not on the next scheduled run); anything that fails is retried with a short back-off and by the scheduled outbox job.
- **Verify:** idempotency tests; job test that repeated runs do not double-notify; test that acknowledging someone else's recipient row is `403`.

### 3.6 Safety check-ins (CHK)

- **CHK-1 MUST** Create (title, due time in the future, grace minutes), list, edit before escalation, cancel, complete ("I'm safe"), snooze.
- **CHK-2 MUST** Snooze at most 3 times per check-in.
- **CHK-3 MUST** Scheduler: reminder 15 minutes before due; overdue only after due time **plus grace**; the person is notified when overdue; trusted contacts are told only after a configurable delay (default 10 min) with no response, once.
- **CHK-4 MUST** A missed check-in is never presented as an emergency. Contact wording says it does not confirm one.
- **CHK-5 MUST** If contacts were told and the person then confirms safe, the same contacts are told it is resolved.
- **CHK-6 MUST** Every step is claimed atomically before notifying, so overlapping runs never double-alert.
- **Verify:** scheduler tests with injected clock; test that an in-grace check-in is not overdue.

### 3.7 Location sharing (LOC)

- **LOC-1 MUST** Start a share with purpose, recipients, precision (`approximate` | `precise`), consent version and duration. Needs `location-sharing` consent.
- **LOC-2 MUST** Every recipient must be an active trusted contact who consented. Active shares and total life depend on the plan (free: 5 shares, 24 hours; VIP: 15 shares, 72 hours), extension included.
- **LOC-3 MUST** Owner can pause, resume, change precision, extend (within the cap), and stop at any time.
- **LOC-4 MUST** `approximate` shares are rounded to about 1 km and hide accuracy; only `precise` shares and the owner see exact values.
- **LOC-5 MUST** Stopped, paused and expired shares return no position. A recipient whose consent was withdrawn is refused (`404`).
- **LOC-6 MUST** Every recipient read is logged; the owner can read the log (90 days).
- **LOC-7 MUST** Owner posts positions at most once per second; old points are deleted after 30 days; expired shares are kept 90 days for audit.
- **LOC-8 MUST** Staff see share metadata only, never coordinates. Staff may stop a share (audited).
- **Verify:** tests for rounding, expiry, revoked recipient, non-contact recipient, and the 24-hour cap.

### 3.8 Device events (DEV)

- **DEV-1 MUST** The app can submit `crash-suspected`, `fall-suspected` or `sos-hardware-trigger` with an allowlisted numeric summary (`peakG`, `speedKmh`, `durationMs`, `impactCount`), optional location and confidence. No raw sensor streams, audio or free text.
- **DEV-2 MUST** Requires: authenticated session linked to a device, `device-events` consent, `Idempotency-Key`, timestamp within 24 hours and not in the future, at most 50 events per device per day.
- **DEV-3 MUST** Suspected crash/fall is recorded; an emergency exists only after the person confirms ("I need help"), or when they pre-approved automatic alerts and did not answer before the deadline (`autoConfirmAfterSeconds`, 10-60 s, stored as `autoConfirmAt`). The app confirms at the deadline (`POST /device-events/{id}/auto-confirm`); a scheduled job (`process-device-events`, every minute) does the same if the phone could not. A person who answered is never alerted. They can dismiss ("I'm fine").
- **DEV-4 MUST** A hardware SOS press is an explicit user action and creates the emergency immediately.
- **Verify:** tests for each gate and for "no emergency without confirm".

### 3.9 Organizations: application, verification, operations (ORG)

**Application and verification**

- **ORG-1 MUST** Public application form (organization name, category, address, services, contact, declaration). Returns a reference and a one-time status code. The applicant can check status anonymously with both; references alone reveal nothing.
- **ORG-2 MUST** Reviewer workflow: pending, under review, changes requested, approved, rejected, with a reason recorded for every decision.
- **ORG-3 MUST** Approval creates one verified organization (idempotent) with an operational type: hospital, ambulance, police, support-point or other.
- **ORG-4 MUST** Verification never promises availability or response, and the wording says so.
- **ORG-5 SHOULD** Supporting documents are uploaded to private storage with malware scanning and reviewed in the console.
- **ORG-6 MUST** Staff can suspend or reinstate an organization; suspension immediately blocks its operators.

**Operators and profile**

- **ORG-7 MUST** Staff link an existing active user to an organization with role `admin` or `operator`; staff can suspend, reinstate or remove a link.
- **ORG-8 MUST** Organization admins edit the service profile (phone, services, hours, service radius, location). Location changes are audited.
- **ORG-9 MUST** Organization-level availability (`available`, `limited`, `unavailable`) and capacity: beds, ICU beds, emergency bays (hospital), ambulances available, officers on duty (police). Presented as information, not a promise.
- **ORG-10 MUST** Ambulance operators set personal status (`available`, `busy`, `offline`) and post position. Going offline clears the position. Position is shown to a requester only while that operator works the requester's accepted case and only if it is less than 5 minutes old.

**Requests and cases**

- **ORG-11 MUST** Users find verified organizations near a point (geo query, max 100 km), filter by type.
- **ORG-12 MUST** A request has a data scope chosen by the user from `identity`, `contact`, `location`, `medical-details`; `Idempotency-Key`; max 3 open requests per user; rejected if the organization reports `unavailable`.
- **ORG-13 MUST** Sharing `location` requires the location in the request and `location-sharing` consent. Sharing `medical-details` requires saved details with sharing on plus consent.
- **ORG-14 MUST** Organization members see a queue and each case. **Before acceptance**: no name, phone or medical details, and location only rounded to about 1 km. **After acceptance, to the assignee or an organization admin**: exactly the chosen scopes. After a case ends, exact location and medical details are no longer shown.
- **ORG-15 MUST** Case state machine (section 5.1). Accept is first-wins; only the assignee (or an admin) may start, complete or release; decline, complete and release need a reason; every transition is atomic, audited and recorded on the case timeline.
- **ORG-16 MUST** The requester is notified of accepted, started, completed, declined; wording never confirms dispatch. They can cancel until the case is in progress; cancelling notifies the assignee.
- **ORG-17 MUST** Members can add internal notes and visible ETA updates while a case is accepted or in progress.
- **ORG-18 MUST** New requests notify the organization's active members.
- **Verify:** tests for the state machine, the accept race, data release before/after acceptance, and that foreign organizations get `404`.

### 3.10 Notifications (NOT)

- **NOT-1 MUST** In-app notifications (list, unread count, mark read, delete), kept 90 days.
- **NOT-2 MUST** Push through FCM to each active device; lock-screen text is generic; details only in-app. Invalid tokens are removed.
- **NOT-3 MUST** SMS and email go through a durable outbox with retries (5 attempts, backoff), crash recovery for items stuck in `sending`, and at-least-once semantics. Only provider webhooks may mark `provider-delivered`.
- **NOT-4 MUST** Users set per-type preferences (channels, enabled). Alerts about the user's own emergency cannot be silenced by these.
- **NOT-5 SHOULD** Message templates are managed by staff and used by senders. Locales supported.
- **Verify:** tests that no code path sets `provider-delivered` except the webhook; test of stale `sending` recovery.

### 3.11 AI safety assistant (AI)

- **AI-1 MUST** Optional assistant for safety guidance. It never claims to dispatch help or diagnose.
- **AI-2 MUST** Phone and email patterns are redacted before any provider request; location and profile data are not sent by default.
- **AI-3 MUST** Rate limited per minute and per day (100 messages per user per day); max 50 active conversations; deleting a conversation deletes its messages; retention 30 days.
- **AI-4 MUST** Self-harm, violence or medical-emergency cues return a fixed safe response pointing to local emergency services.
- **AI-5 MUST** If no provider is configured the status endpoint says `available: false`; provider and model names are not exposed.
- **Verify:** tests with a mocked provider for redaction and safe responses.

### 3.12 Billing and VIP (BIL)

- **BIL-1 MUST** Plans are configured by staff (name, price, currency, interval, benefits). **No price is hard-coded anywhere.** A plan cannot open for checkout without a price above zero, an interval and a benefit. Price/interval cannot change while checkout is open.
- **BIL-2 MUST** The public pricing page and API show only the active plan, or "to be announced".
- **BIL-3 MUST** Checkout creates a provider order from the stored plan. VIP is granted only after a **provider-verified capture**: either the signed client verification, the signed webhook, or reconciliation from the provider API. Browser success alone never grants VIP.
- **BIL-4 MUST** Webhooks verify the signature over the raw bytes, de-duplicate by event id, and are safe to retry.
- **BIL-5 MUST** Reconciliation recovers customers who paid but whose browser and webhook both failed.
- **BIL-6 MUST** Refunds: user requests; staff approve or reject with a reason. Approval claims the request atomically before calling the provider, so it can never refund twice; final status comes from the provider webhook; entitlement is revoked on a full refund.
- **BIL-7 MUST** Essential safety features are never locked behind payment: SOS, trusted-contact alerts, automatic organization SOS, hardware SOS, crash/fall detection, check-ins and live location during an SOS are identical for every account. VIP raises capacity and convenience only, through `src/server/entitlements.ts` (more trusted contacts, organizations, location shares and share duration, families, assistant messages, exports, a custom SOS message, priority support).
- **Verify:** Razorpay test-mode run of order, verify, webhook, reconcile and refund; test that a double approve creates one provider refund.

### 3.13 Support, incidents and contact form (SUP)

- **SUP-1 MUST** Users open tickets and exchange messages; staff reply publicly or add internal notes (never shown to users); staff can assign, resolve, close, reopen. Staff replies notify the user.
- **SUP-2 MUST** Users file incident reports; moderators request information, resolve or dismiss with a reason; the reporter is notified and can add information.
- **SUP-3 SHOULD** Incident evidence upload to private storage with scanning.
- **SUP-4 MUST** The public contact form stores a message for the Support inbox, is rate limited and honeypot/consent protected.

### 3.14 Admin Console (ADM)

The Admin Console is one staff application with one login and one role-aware sidebar. It has exactly four roles: Administrator, Support, Organization Reviewer and Moderator. Do not create separate role portals or a fifth role.

- **ADM-1 MUST — Administrator navigation:** Overview (Dashboard); People (Users); Organization management (Applications & verified organizations, Organization requests, operators within organization details); Safety operations (Emergency events, Check-ins, Incident reports); Communication (Notifications, Support & contact inbox, AI activity); Plans & payments (VIP plans, Payments & subscriptions, Refunds); Administration (Staff accounts & roles, Audit logs, Security events, Integrations & jobs, Platform settings); My account (My profile & security).
- **ADM-2 MUST — User detail consolidation:** Families and Trusted Contacts are not separate Admin sidebar pages or standalone Admin resources. The User detail view combines account overview, active family memberships and pending invitations, trusted-contact relationship and consent metadata, device/session metadata, privacy consent history, permitted safety activity counts, and subscription history for staff with billing permission. Keep all family, trusted-contact and location APIs/models for the mobile client. Never display trusted-contact phone numbers, exact user location, location coordinates or continuous location history in Admin.
- **ADM-3 MUST — Organization-first operations:** The Administrator dashboard prioritizes applications awaiting review, applicant updates requested, verified organizations, active operators and open organization requests. Each metric links to its filtered operational queue. Organization applications support reviewer assignment, priority, document review, request-changes, approval and rejection with reasons. Verified organization detail includes services, operating information, verification state and linked operators. Organization requests show operational state, allowed data-scope metadata and a status/timing timeline only; never expose request coordinates or user medical details to general Admin screens.
- **ADM-4 MUST — Role scope:** Administrator has full platform administration. Support can use masked user lookup, support tickets and the public contact inbox; no family/contact details, private location, emergency case details, billing or staff management by default. Organization Reviewer can manage organization applications, verified organization records, operators and organization requests. Moderator can review and moderate incident reports/appeals only; no unrelated user, family, billing, emergency or location access by default. The server enforces permissions on every read and mutation, not only the sidebar.
- **ADM-5 MUST** Each list: server-side pagination, search, filters, sorting, date range, empty/loading/error/denied states. Each record: a detail view with fields, permitted actions and its audit history. User detail must combine family and trusted-contact information instead of separate Admin pages.
- **ADM-6 MUST** Actions are state transitions checked atomically against the current state; destructive ones need a reason of at least 5 characters; every one writes an audit entry.
- **ADM-7 MUST** Privacy by design: phone numbers and emails masked in lists; no trusted-contact phone numbers, user location coordinates, precise location, AI message content or secrets anywhere in general Admin views. Emergency event lists may show category, state, timestamps and recipient delivery metadata only; no user-provided emergency note or location snapshot. More sensitive case details require an explicit operational purpose and a separately audited, least-privilege workflow.
- **ADM-8 MUST** CSV export is permission-gated, capped, audited and formula-injection safe.
- **ADM-9 MUST** Dashboard: role-aware counts, an organization-first "needs attention" queue for organization staff, relevant role-specific operational metrics and 7/30/90-day trends. Settings: only values the running code reads, validated, versioned, audited and revertible. Integrations: configured/not configured for each provider and scheduled job status, never secret values.
- **ADM-10 MUST — Staff administration:** Administrators can invite/create staff by email using a one-time password-setup link, assign only the four allowed roles, grant allow-listed extra permissions, resend pending invitations, suspend/reactivate staff and revoke sessions. Cannot suspend/demote/remove the last active Administrator or change own account through staff bulk actions. Staff can manage their own profile and MFA. MFA changes require current-password re-authentication, current authenticator/recovery verification as appropriate and an audit record. Staff role changes and resets revoke sessions.
- **ADM-11 MUST** Audit log is append-only and exportable by permission. Security events (sign-in failures, rate limits, refresh reuse, staff changes) are visible to Administrators.
- **ADM-12 MUST** Accessible: keyboard operable, labelled controls, focus-trapped dialogs, readable contrast in light and dark themes, and role-filtered navigation with direct API authorization.

### 3.15 Public website (WEB)

- **WEB-1 MUST** Pages: Home, About, Features, How it works, Safety guide, Organizations (with application form and status check using both reference and one-time status code), Pricing, FAQ, Download, Contact, Privacy policy, Terms, Emergency disclaimer.
- **WEB-2 MUST** The disclaimer appears on every page that discusses safety features.
- **WEB-3 MUST** No fabricated testimonials, statistics, store links, awards or partner logos. Unlaunched features say "coming soon".
- **WEB-4 MUST** Responsive, accessible (WCAG 2.2 AA), fast (LCP under 2.5 s on a mid-range phone), with metadata, `robots.txt`, `sitemap.xml`, manifest.
- **WEB-5 MUST** No dead buttons or placeholder links.
- **WEB-6 MUST** Legal pages are reviewed by a lawyer before launch.

### 3.16 Scheduled jobs (JOB)

| Job | Purpose | Schedule |
|---|---|---|
| check-in-scheduler | reminders, overdue, contact alerts | every 5 min |
| process-notification-outbox | send SMS/email/push, retries, recovery | every 2 min |
| process-emergency-escalations | follow-ups, owner warning | every 5 min |
| reconcile-payments | recover paid-but-ungranted orders | every 15 min |
| expire-sessions-and-tokens | delete expired sessions and OTPs | hourly |
| purge-expired-data | retention purge | daily 03:00 UTC |

- **JOB-1 MUST** Jobs are `GET`, authenticated by `CRON_SECRET` in constant time, run under a lock, idempotent, bounded in time and batch size, and leave a run record.
- **JOB-2 SHOULD** Notification retries move to a managed queue if volume demands it.

---

## 4. Non-functional requirements

### 4.1 Security

- **SEC-1 MUST** HTTPS only; HSTS; `X-Frame-Options: DENY`; `nosniff`; strict referrer policy; a Content-Security-Policy: strict per-request nonce for the Admin Console and sign-in pages; the static public pages use a fixed policy (`unsafe-inline` scripts) because they are cached and have no accounts or user content.
- **SEC-2 MUST** CSRF: every cookie-authenticated mutation must come from the app's own origin (global proxy). Bearer and webhook callers are exempt.
- **SEC-3 MUST** Rate limits on every public and write endpoint; the limiter **fails closed** in production.
- **SEC-4 MUST** Object-level authorization on every read and write (no IDOR); unknown and forbidden are indistinguishable (`404`).
- **SEC-5 MUST** Secrets only in environment variables; production refuses to start without required ones; passwords hashed with Argon2; tokens and OTPs stored hashed; contact numbers, push tokens and medical details encrypted at rest.
- **SEC-6 MUST** Responses never include password hashes, token hashes, encrypted fields or stack traces.
- **SEC-7 MUST** Webhooks verified on raw bytes in constant time; replay-safe.
- **SEC-8 MUST** Every audit entry stores who, what, when, why and request id; raw IPs and emails are never stored, only keyed fingerprints.
- **SEC-9 SHOULD** Dependency audit and secret scanning in CI.

### 4.2 Reliability and correctness

- **REL-1 MUST** State changes use conditional atomic updates (`findOneAndUpdate` with the expected state); races return `409`.
- **REL-2 MUST** Creates that a client may retry are idempotent.
- **REL-3 MUST** A failure in one notification channel never blocks another or the request.
- **REL-4 MUST** A crashed job run loses nothing: claims expire and items are retried.
- **REL-5 MUST** `/health/live` and `/health/ready` (database, configuration, rate limiter).

### 4.3 Performance targets

- API p95 under 400 ms for reads and 800 ms for writes at 100 requests/s on the intended Atlas tier. Lists use indexed keyset pagination. Public pages are statically rendered where possible. These targets are verified by a load test before launch.

### 4.4 Accessibility and usability

- WCAG 2.2 AA for the website and console: semantic landmarks, labelled form fields, visible focus, no color-only meaning, reduced-motion respected, dialogs trap focus.

### 4.5 Observability

- Structured, secret-free server logs with request id; job run records; admin Integrations and Security views; alert on repeated job failure or readiness failure (to be configured in the host).

### 4.6 Testing

- **TST-1 MUST** Unit tests for pure logic, registry integrity, route conventions, API.md sync.
- **TST-2 MUST** Integration tests against a real MongoDB for: token rotation and reuse, case claim race, refund claim, check-in scheduler, escalation, privacy export/deletion, location access.
- **TST-3 MUST** Provider tests in sandbox mode (Razorpay, Twilio, Resend, FCM, AI).
- **TST-4 MUST** Browser end-to-end tests: public pages, forms, admin login with MFA, one full admin action per section, with an accessibility scan.
- **TST-5 SHOULD** Load test of the main read and write paths.

---

## 5. State machines

### 5.1 Organization case (OrganizationRequest)

| Action | From | To | Who | Reason |
|---|---|---|---|---|
| (create) | | submitted | requester | |
| acknowledge | submitted, queued, delivered | acknowledged | any member | no |
| accept | submitted, queued, delivered, acknowledged | accepted | any member, first wins, becomes assignee | no |
| decline | submitted, queued, delivered, acknowledged | declined | any member | **yes** |
| start | accepted | in-progress | assignee or org admin | no |
| complete | in-progress | completed | assignee or org admin | **yes** |
| release | accepted, in-progress | acknowledged | assignee or org admin | **yes** |
| cancel | submitted, queued, delivered, acknowledged, accepted | cancelled | requester (or staff) | staff: yes |
| expire | submitted, queued, delivered, delivery-failed | expired | staff | yes |

Terminal: completed, declined, cancelled, expired. Nothing leaves a terminal state.

### 5.2 Emergency

created, active, then cancelled or closed. Staff may reopen a closed or cancelled event (audited). Recipient: queued, sending, sent, provider-delivered, acknowledged (with response), failed, cancelled.

### 5.3 Check-in

scheduled, reminded, then completed, or overdue (after grace) and contacts alerted once; snoozed (max 3); cancelled.

### 5.4 Location share

active, paused, stopped, expired. Total life at most 24 hours.

### 5.5 Refund

requested, pending (claimed), processed or failed; or rejected. Final state from the provider webhook.

### 5.6 Notification outbox

queued, sending, sent, provider-delivered or failed or cancelled. `provider-delivered` only from a provider webhook.

### 5.7 Organization application

pending, under-review, changes-requested, approved or rejected; verified organizations can be suspended and reinstated.

### 5.8 Privacy request

export: ready, completed (after download) or expired. Deletion: requested, in-review, completed or rejected; cancelled by the user at any time before completion.

---

## 6. Data

### 6.1 Core collections

Users, Sessions, Devices, RefreshTokens, OtpChallenges, ConsentRecords, PrivacyRequests, EmergencyDetails (encrypted), Families, FamilyMembers, FamilyInvitations, TrustedContacts, Emergencies, EmergencyRecipients, CheckIns, LocationShares, LocationPoints, LocationAccessLogs, DeviceEvents, Organizations, OrganizationApplications, OrganizationMembers, OrganizationRequests, CaseUpdates, NotificationOutbox, NotificationDeliveries, NotificationTemplates, NotificationPreferences, InAppNotifications, AiConversations, AiMessages, SubscriptionPlans, PaymentOrders, Payments, Subscriptions, Refunds, PaymentWebhookEvents, SupportTickets, SupportMessages, ContactSubmissions, Incidents, StaffAccounts, AuditLogs, SystemSettings, JobRuns, JobLocks.

### 6.2 Identity rules

Phone numbers are E.164 and unique per account. A deleted account's phone is replaced by a non-reusable placeholder. Staff are separate from users.

### 6.3 Retention

| Data | Kept |
|---|---|
| Location points | 30 days |
| Expired location shares | 90 days after expiry |
| Location access log | 90 days |
| Device events | 90 days |
| In-app notifications | 90 days |
| AI conversations | 30 days or until deleted |
| Consent ledger | until account deletion, then anonymized |
| Audit log | 2 years (owner-confirmed) |
| Payments | per tax law (owner to confirm) |
| Incident report details and attachments | 90 days after resolution or dismissal |
| Organization application contact and review details | 90 days after a final decision; 180 days after last activity if undecided |
| Organization application documents | 90 days after a final decision; 180 days after last activity if undecided |
| Closed support ticket details and messages | 90 days after closure |
| Public contact submissions | 90 days after creation |
| Notification outbox and delivery records | 90 days after creation; stale queued/sending items are discarded |
| Export files | not stored; generated on download; link valid 7 days |

---

## 7. Configuration (environment)

`NEXT_PUBLIC_APP_URL` (https), `MONGODB_URI`, `MONGODB_DB_NAME`, `SESSION_SECRET`, `MFA_ENCRYPTION_KEY`, `OTP_HASH_SECRET` (each at least 32 chars), `CRON_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `ADMIN_BOOTSTRAP_SECRET` (+ `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, `ADMIN_BOOTSTRAP_SECRET_INPUT` for the one-time first-admin script), `SMS_PROVIDER` + `TWILIO_*`, `EMAIL_PROVIDER` + `RESEND_*`, `PUSH_PROVIDER` + `FCM_*`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`. In production the app refuses to connect to the database if a required value is missing or a placeholder.

---

## 8. Acceptance criteria (definition of done)

The product is launch-ready only when **all** hold:

1. `tsc --noEmit`, ESLint and `next build` are clean on a fresh `npm ci`.
2. All unit and integration tests pass; browser tests pass with no critical accessibility violations.
3. Every MUST in section 3 passes its Verify line.
4. `API.md` matches the routes (enforced by test) and a mobile developer can build a client from it alone.
5. Provider sandbox runs succeed for payments, SMS, email, push and AI; webhooks verified with real signatures.
6. A load test meets section 4.3.
7. No hard-coded price, no placeholder link, no fabricated claim, no secret in the repository or any response.
8. `npm run migrate` and `npm run create-first-admin` work on a clean database; the bootstrap refuses to run when an Administrator exists.
9. Legal pages reviewed; retention values confirmed; the emergency disclaimer is present wherever required.
10. The owner has completed the deployment checklist in `STATUS.md`.

## 9. Non-goals

Dispatching or integrating with emergency services; a user web portal; selling or sharing data for advertising; any claim of guaranteed response time; automatic location sharing by family membership; storing raw sensor data or audio.
