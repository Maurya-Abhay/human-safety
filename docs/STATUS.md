# HumanSafety: Project Status and Handoff

Read this first, then `REQUIREMENTS.md` (what must be true) and `API.md` (generated contract). This file says exactly what is done, what is not, and how to finish the rest. Update it whenever work lands.

**Verification state (2026-12-06):** backend typecheck and production build pass; full backend tests pass 213 with 2 MongoDB integration tests skipped. Full mobile tests pass 91/91, typecheck passes, and Android/iOS Expo exports succeed. Full lint has no errors, with 11 existing backend unused-import warnings and 1 existing mobile unused-import warning. Route docs and snapshot agree at 180 handlers / 231 method-path operations. A critical backend production-tree `cross-spawn` advisory and mobile production dependency advisories remain. MongoDB/provider/deployment/load/legal/device checks still require owner resources (section 6).


## Admin consolidation update (2026-11-30)

The Admin Console was reorganized around one shared application and exactly four role templates. The sidebar is grouped by Overview, People, Organization management, Safety operations, Communication, Plans & payments, Administration and My account. The Administrator dashboard puts organization applications, applicant updates, verified organizations, operators and organization requests first.

The standalone Admin page/resource entries for Families, Family Members, Trusted Contacts and Location Shares were removed. Their mobile API routes and database models remain. Family membership/member/invitation and trusted-contact consent metadata are consolidated into the permission-gated Administrator User detail. Support receives masked user lookup only; Support, Organization Reviewer and Moderator do not receive relationship/session/privacy detail by default. Moderator reviews incident and peer-support reports only. General Admin views omit exact coordinates, location snapshots, emergency free-text notes and trusted-contact phone numbers.

The Staff Accounts page now invites staff by email with a one-time 30-minute password-setup link, records only the token hash, and supports resending pending invitations while invalidating the previous link. The public Organizations page includes an application-status lookup using the reference and one-time status token. Organization applications support reviewer assignment and priority; verified organization details include services, operating information and linked operators. A migration backfills review priority and assignee fields. MongoDB connection failure resets the cached rejected connection promise.
Dashboard KPI cards now deep-link to their correct operational tabs/filters. The shared ResourceView reads validated query filters on initial load; organization-request, incident and support `open` filters are explicit server-side presets, and support has an `unassigned` filter. VIP-user counts were removed from the User list path because VIP is managed in Billing/Subscriptions.

This is an implementation update, not a production-readiness declaration. It still requires full typecheck, lint, unit/integration/E2E execution, provider sandbox checks, Vercel preview tests and load/security verification.

## 0. Latest independent audit (read this first)

An independent audit re-ran everything from a clean `npm ci`. Results:

**Verified by running it:** `tsc --noEmit`, `eslint .`, `vitest` (177 passing, 2 skipped because they need `MONGODB_TEST_URI`), `next build`, and a production server (`next start`) for headers, CSRF and a small load test.

**Found broken and fixed in this audit**

- The project did **not build** from a clean install (2 type errors in tests, 5 lint errors, 2 failing tests). Fixed.
- Every public page had become dynamic (`ƒ`, rendered per request, `no-store`) because the root layout called `connection()` and the proxy matched all routes. Public pages are static again (`○`, CDN cacheable; pricing refreshes every 5 minutes). The nonce-based CSP now applies only to the Admin Console and sign-in pages (which must be dynamic); public pages use a static CSP from `next.config.ts`. Locked by `tests/unit/performance-guards.test.ts`.
- Missing indexes for the hot queries (outbox due items, check-in scheduler, audit history, location recipients, reconciliation, admin default sort). Added; run `npm run migrate` on deploy. Removed an unused text index and an unused model.
- Admin user search by phone or email now uses an index instead of scanning the collection.
- Staff idle-timeout no longer writes to the database on every request (at most once a minute).
- Staff invitation links last 24 hours (they only set a password; MFA is still required at first sign-in).
- AI assistant now has a daily ceiling (100 messages per user) as well as the per-minute limit; the rate limiter reuses its Redis client.
- Admin filters that were hard-coded inside the generic engine ("open" groups, "unassigned") are now declared in `resources.ts`.
- Lint-safe rewrites of three admin components (no state set inside effects).

**Measured (small sandbox, one process, load generator on the same machine; not a production number):** static home page about 466 requests/s with median latency 65 ms; a function route about 380 requests/s with median 84 ms.

**Still NOT verified by anyone (needs your accounts or a real browser):** MongoDB behavior and the integration tests, Razorpay, Twilio, Resend, FCM, the AI provider, Upstash, Vercel Cron, Playwright and accessibility runs. Also not re-read line by line in this audit: registration and email-verification routes and a few admin flows.

**Honest completion estimate**

| Measure | Estimate |
|---|---|
| Features implemented in code | about 92% |
| Behavior actually verified | about 55-60% |
| Ready to launch | about 75% (the rest is the owner-side verification in section 5, P0) |

Do not call the product launch-ready until the P0 list in section 5 has evidence.

## 0.1. Emergency share + countdown update (2026-12-06)

Implemented in source. Stage 1 verification results:

- Manual SOS countdown default is now 15 seconds in the MongoDB schema, API defaults and mobile fallback. Existing user-configured values are preserved; the mobile settings screen still permits 3–30 seconds and Send now remains available.
- SOS creation generates a 256-bit random bearer token, stores only its SHA-256 hash, and places the link in the trusted-contact notification text when `NEXT_PUBLIC_APP_URL` is configured with HTTPS (localhost is allowed for local development).
- `/emergency/{token}` is a noindex, no-store page. Its public API exposes only display name, category, state, latest shared coordinates and timestamps; it does not expose phone numbers, trusted contacts or free-text emergency notes. It refreshes every 15 seconds.
- Links expire after 24 hours and are revoked on user cancellation, user resolution, Admin cancellation/closure and privacy deletion. The public endpoint is rate-limited by IP and token and sends no-referrer/no-store headers.
- `API.md`, `SETUP_AND_HANDOFF.md` and this status file were updated. Run `npm run migrate` after deployment to create the new unique sparse token-hash index.

**Verified:** backend typecheck, lint (0 errors, 11 warnings), unit tests (195 passed; 2 MongoDB tests skipped), production build, API-doc sync test; mobile typecheck, lint (0 errors, 1 warning), and endpoint-map contract tests (13 passed). The mobile full suite still fails one organization-applications workspace-switch test when run after the detail-view test; that test passes alone and was reported as an existing issue before this update.

**Still not verified:** mobile Android/iOS bundles, database index migration, actual SMS/push delivery, public-page browser behavior, real-time location refresh on devices, MongoDB integration tests and provider/deployment checks. Dependency audit reported 5 backend and 26 mobile advisories; `npm audit --omit=dev` reported one critical backend `cross-spawn` advisory and mobile `glob`/`minimatch` advisories. Do not treat this update as production-ready until these issues are reviewed and required checks pass.

## 0.2 Family safety and public directory update (2026-12-06)

Implemented in source:

- Family-only location sharing, SOS/check-in alert preferences, selected-recipient safe places and journeys. Sharing requires separate consent and recipient selection; journeys are foreground-only, and membership alone never grants location access.
- Public `/emergency-directory` page and unauthenticated API, sourced only from admin-verified Organization records. Supports nearby/type filters, call controls, an OpenStreetMap map embed and public issue reports.
- Admin directory-report queue in the Organizations tabs. Reports can be marked reviewed or dismissed with a required staff reason and audit trail.
- Public reports are rate-limited, store a keyed IP fingerprint (not a raw address), and are deleted 90 days after resolution or after 180 days if unresolved.

**Verified:** API reference and mobile snapshot match at 170 route handlers / 218 method-path operations; mobile endpoint-map contract tests pass 13/13. Backend typecheck, targeted ESLint, all 202 runnable unit tests (2 DB tests skipped), production build and API-doc test pass. Mobile typecheck passes. The built directory page returned HTTP 200 in a browser check.

**Not verified:** the directory API fails closed with HTTP 429 on the local production server because Upstash rate-limit credentials are not configured; no MongoDB test DB is available for listing, report, Admin action or retention tests. The known mobile full-suite test failure remains. Community-support matching is not yet implemented.

## 0.3 Consent-gated voice alerts (2026-12-06)

Implemented in source. SOS voice calls are separately enabled by the sender, require sender consent and the invited registered recipient's opt-in, and use the notification outbox with Twilio Voice. External-number contacts are not called. The spoken message is generic and includes no location, notes or other emergency details. Sender consent/preference withdrawal, recipient consent withdrawal, and SOS cancellation/resolution cancel queued calls. Delivery remains at-least-once and provider acceptance does not prove a person answered.

Mobile incoming-contact screens support opt-in at acceptance and later withdrawal; the SOS protection screen exposes sender consent, enablement and provider-unavailable messaging. The privacy consent list includes voice consent withdrawal. API documentation and the mobile route snapshot include the recipient-consent endpoint.

**Verified:** backend and mobile typechecks, backend voice-policy/API-doc unit tests, backend lint for changed voice files, mobile route-contract tests (13/13), and mobile lint for changed UI/API files pass. The docs/snapshot agree at 171 handlers / 219 method-path operations.

**Not verified:** MongoDB integration, configured Twilio call delivery and retries, mobile device UX, and the full mobile suite. Outbox processing is at-least-once; Twilio acceptance followed by a database failure can lead to a duplicate retry.

## 0.4 Adult self-attested peer support (2026-12-06)

Implemented in source:

- Adults opt in through an explicit 18+ self-attestation, separate peer-support consent and approximate-location consent. Availability expires after four hours; matching stores coordinates rounded to 0.01 degrees and returns only coarse distance bands.
- Request lifecycle supports incoming/outgoing requests, accept/decline/close, blocks/unblocks and moderator reports. Reports automatically block the other user and are reviewable by the Moderator role.
- Phone numbers are returned only for an unblocked, unexpired accepted request while both users retain peer-support consent. Exact location is never returned.
- Privacy export includes the person's peer-support profile, request history, submitted reports and block timestamps. Account deletion removes profiles, requests and blocks and anonymizes retained reports.
- Mobile includes opt-in, matching, consent management, request actions and reporting with English and Hindi safety copy. The user can withdraw either consent in Privacy settings; peer-support withdrawal closes active connections.
- Nine backend route handlers add 12 method-path operations; the Admin Console has 23 resources and the current mobile endpoint map has 156 entries.

**Verified:** backend peer-policy, consent-withdrawal and Admin-registry tests; full backend suite, full mobile suite including peer-support phone-visibility tests, typechecks, lint, production build, API-doc/snapshot contract tests, and Android/iOS Expo exports.

**Not verified:** MongoDB integration/index migration, provider delivery, and physical-device location and accessibility behavior. The two MongoDB integration tests are skipped without a dedicated `MONGODB_TEST_URI`.

## 1. Snapshot

| Item | Count / state |
|---|---|
| API methods | 231 across 180 route handlers (see `API.md`) |
| Admin resources (one shared engine) | 23 |
| Mongoose models | 62 |
| Public website pages | 15 total: 14 marketing/legal pages plus the private-by-link emergency share page |
| Admin Console pages | 21 route pages (plus the catch-all and separate authentication routes) |
| Scheduled jobs | 7, registered in `vercel.json`, all `GET` |
| Unit tests | Backend: 213 passing, 2 MongoDB integration tests skipped. Mobile: 91 passing. |
| Typecheck / lint / build | Both typechecks pass; full lint has 0 errors (11 existing backend and 1 existing mobile warnings); backend production build and Android/iOS Expo exports pass. |
| Public/admin-login browser checks | 15 passed on the prior baseline; Admin role workflows and both themes still need fresh E2E/a11y runs |
| Admin demo seed | 31 record groups previewed; dry-run performed without database access |
| Production dependency audit | One critical backend `cross-spawn` advisory and mobile `glob` / `minimatch` advisories remain (section 5) |
| Mobile app | Expo React Native app in `HumanSafety-Mobile/`, using the shared `/api/v1` backend. |

**Overall:** substantial implementation is present, including private attachments and expanded retention enforcement. The product is **not launch-ready** until the remaining implementation, tests, external provider checks, legal review and deployment checks below are complete.

## 2. Commands

```bash
npm ci
cp .env.example .env.local        # fill values; providers can stay "disabled" locally
npm run dev                       # http://localhost:3000
npm run typecheck && npm run lint && npm test
npm run build
npm run docs:api                  # regenerate API.md after adding/changing any route (a test fails if stale)
npm run migrate                   # create/sync all MongoDB indexes (run on every deploy)
npm run create-first-admin        # one-time; refuses if an Administrator already exists
# Set MONGODB_DB_NAME=humansafety_demo in .env before seeding.
$env:DEMO_SEED_CONFIRM="YES"; $env:DEMO_SEED_DRY_RUN="YES"; npm run seed:admin-demo
$env:DEMO_SEED_CONFIRM="YES"; Remove-Item Env:DEMO_SEED_DRY_RUN -ErrorAction SilentlyContinue; npm run seed:admin-demo
```

First admin needs `ADMIN_BOOTSTRAP_SECRET`, `ADMIN_BOOTSTRAP_SECRET_INPUT` (same value), `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`. The account must enrol MFA at first sign-in.
The demo seeder refuses production and any database name not ending in `_demo`; it uses synthetic `.invalid` contacts, stable IDs and inert provider/payment records. Run `npm run create-first-admin` with the bootstrap secrets set in that demo environment, then sign in with that Administrator before opening the portal. Demo user/staff password hashes are random and cannot be used to sign in.

## 3. Architecture map (read before changing code)

| Area | Where | Notes |
|---|---|---|
| Mobile/user API | `src/app/api/v1/**/route.ts` | Pattern: `export const POST = route<Params>(async (request, { params }) => { const ctx = await userContext(request, { rate: {...} }); … return success(data, ctx.requestId); })` |
| Auth + rate limit + CSRF for users | `src/server/mobile/context.ts`, `http.ts` | `userContext`, `route`, `parseBody` (Zod), `objectId`, `paginate`, `requireIdempotencyKey` |
| Organization (hospital/ambulance/police) API | `src/app/api/v1/org/[organizationId]/**` | `orgContext` in `src/server/mobile/org.ts`; case state machine in `src/server/mobile/cases.ts` |
| Tokens, devices, refresh rotation | `src/server/auth/tokens.ts` | access 15 min, refresh 30 days, reuse revokes the device family |
| Notifications | `src/server/notifications/notify.ts`, `contacts.ts`; push in `src/server/push/fcm.ts` | in-app is the source of truth; push/SMS via outbox |
| Emergency creation/cancel | `src/server/mobile/emergency.ts` | reused by device events |
| Admin engine | `src/server/admin/engine.ts` (list/detail/actions/export), `resources.ts` (every resource), `route.ts` | add a resource = add a definition; UI is `src/components/admin/ResourceView.tsx` |
| Admin pages | `src/app/(admin)/admin/**` | each page is a thin `ResourcePage` with tabs |
| Settings (only values code reads) | `src/server/settings.ts` | add a setting only if code reads it via `getSettingNumber` |
| Jobs | `src/app/api/v1/jobs/*`, runner `src/server/jobs.ts` | `runJob` = secret check, lock, run record. Exports GET and POST. |
| Env validation | `src/lib/env.ts` | `productionConfigProblems()` blocks production DB connect when config is incomplete |
| Security headers, CSRF | `next.config.ts`, `src/proxy.ts` | |
| Tests | `tests/unit/*` | includes route-convention scan and API.md sync |

**Rules for any contributor (human or AI):** TypeScript only; no new prose docs except `REQUIREMENTS.md`, `STATUS.md`, `API.md`; never hard-code prices or secrets; every state change is a conditional atomic update; every privileged action writes an audit entry; never claim delivery or dispatch that a provider did not confirm; regenerate `API.md` after route changes; keep lint, types and tests green.

## 4. Completion by requirement

Legend: **Done** = implemented and covered by unit tests or reviewed code. **Done (untested vs DB)** = implemented but needs the integration tests in TST-2. **Partial** / **Missing** as stated. **Unreviewed** = code existed from the earlier build and was not re-audited.

| Module | Status | Evidence / gap |
|---|---|---|
| AUTH-1..6, 8 | Done (untested vs DB) | `auth/*`, `tokens.ts`. Added hashed per-IP/identifier limits, E.164 OTP target validation, and all-device revocation on password reset; database flows remain untested. |
| AUTH-7 staff sign-in | Implemented; verify | MFA, recovery codes, MFA reset, last-admin guard, idle and absolute session limits are present. |
| PRIV-1..4 | Implemented; verify | Consent, export, deletion review and encrypted emergency details are present. |
| PRIV-5 retention | Implemented except payment policy; verify | Enforced retention includes 90-day incident/support/contact data, 90-day final-application data/documents, 180-day undecided applications, existing TTL/job policies, and owner-confirmed 2-year audit logs. Payment retention remains undecided. |
| PRIV-6 deletion cascade | Implemented; verify | Account anonymization removes or scrubs related contacts, family data, incidents, support content, medical details, device credentials and other linked data. |
| FAM-1..5 | Done (untested vs DB) | `families/*` |
| CON-1..5 | Done (untested vs DB) | `trusted-contacts/*` |
| EMG-1..6, 8 | Done (untested vs DB) | `emergencies/*`, `emergency.ts`, escalation job |
| EMG-7 owner "resolved" | Implemented; verify | Owner resolution route and state transition are present. |
| CHK-1..6 | Done (untested vs DB) | rewritten this round: grace period, reminder, owner notice, delayed contact alert, resolved notice |
| LOC-1..8 | Done (untested vs DB) | fixed approximate rounding, recipient validation, access log |
| DEV-1..4 | Done (untested vs DB) | `device-events/*` |
| ORG-1..4, 6..18 | Done (untested vs DB) | `org/*`, `organizations/*`, `organization-requests/*`, admin resources |
| ORG-5 documents | Implemented; verify externally | Private Vercel Blob storage, signature/type checks, ClamAV scan, bounded uploads and reviewer-only downloads. Requires configured Blob and TLS ClamAV endpoints. |
| NOT-1..3 | Done (untested vs DB) | outbox crash recovery and race fixes done |
| NOT-2 live push | Unverified | FCM adapter written, never run against Google |
| NOT-4 preferences | Implemented; verify | Channel preferences are enforced; own-emergency alerts remain unsilenceable. |
| NOT-5 templates | Implemented; verify | Managed templates are wired into senders. |
| AI-1..5 | Unreviewed | `ai/*` routes have rate limits; `ai/status` hardened; redaction/safe-response logic not re-audited, no provider tests |
| BIL-1..6 | Done (untested vs DB) | `billing/*`, `refunds.ts`, `reconcile-payments` grants VIP for paid-but-unverified orders; refund webhook state regression has a unit test. |
| SUP-1, 2, 4 | Done / Unverified | support, incidents and public contact route reviewed; database/provider flows remain unverified. |
| SUP-3 attachments | Implemented; verify externally | Incident attachments use private storage, scanning, retention cleanup and audited admin downloads. |
| ADM-1..6, 8, 9 | Implemented; re-verify | grouped role-filtered sidebar, organization-first dashboard, 21 resource registry entries, consolidated User detail and permission-gated sections; email-based staff invitation and resend-invitation workflow; full E2E/DB verification remains |
| ADM-7 | Implemented; verify | Integrations page shows job health and recent run state from job records; sensitive user coordinates and emergency notes are omitted from general Admin views. |
| ADM-10 accessibility | Partial | My Profile and MFA controls are present; Admin Console workflows/themes still need full accessibility and authorization testing. Dark theme uses CSS overrides in `globals.css` (`.admin-theme-dark`) that should become design tokens. |
| WEB-1 | Done | 13 pages exist |
| WEB-2..6 | Partial | Public pages passed automated accessibility checks; links/placeholders and disclaimer placement were reviewed. Lighthouse/performance, full factual review and lawyer review remain. |
| JOB-1 | Done (untested vs DB) | GET, timing-safe secret, lock, run record, time budgets |
| SEC-1 | Implemented; verify in deployment | Nonce-based CSP is configured and the production build succeeds; response headers still need verification on a deployed preview. |
| SEC-2..8 | Done | proxy CSRF, fail-closed limiter, production config guard, no-secret-in-response test |
| SEC-9 | Implemented; verify | GitHub Actions CI and secret scanning are configured. Production audit is clean; full audit reports 1 moderate and 2 critical advisories in Vitest/tinypool development dependencies. |
| REL-1..5 | Done | `/health/ready` checks database, config, rate limiter |
| TST-1 | Partially verified | Backend typecheck, lint (warnings only), unit tests and production build ran successfully; mobile typecheck/lint ran successfully and endpoint-map tests passed. One mobile integration test still fails in suite order; two MongoDB integration tests are skipped. |
| TST-2 | Partial / blocked on DB | Concurrent case-claim and retention integration tests exist but were skipped without `MONGODB_TEST_URI`; the matrix in section 5 still needs coverage. |
| TST-3 | Blocked externally | Provider sandbox runs require owner credentials and provider accounts. |
| TST-4 | Partial | 15 public-page/admin-login Playwright/axe checks pass. Contact/application workflows, admin MFA/actions and full Admin Console accessibility remain. |
| TST-5 | Partial | Local readiness load harness exists; it does not prove the Atlas-tier API performance targets. |

## 5. What remains before launch

The local implementation backlog is substantially addressed. Do not equate implementation with verification; the entries below remain open until their evidence exists.

**P0: required before launch**

1. **Complete TST-2 coverage.** The integration suite contains concurrent organization-case claiming and retention-purge tests, but both were skipped because `MONGODB_TEST_URI` is unset. Add the remaining cases from the original matrix: refresh reuse, duplicate refunds, check-in/escalation idempotency, privacy export/deletion blockers, location-share authorization/rounding, organization data release, and stale outbox recovery. Run everything against a dedicated test database.
2. **Provider sandbox runs (TST-3).** Razorpay, Twilio, Resend, FCM and AI-provider tests need owner credentials and provider accounts; record real signed webhook and delivery outcomes.
3. **Complete TST-4.** The 15 public-page/admin-login Playwright/axe checks pass. Add contact/application workflows and admin MFA/actions, audit the Admin Console and both themes, and resolve remaining findings.
4. **Real-environment smoke test.** Deploy a Vercel preview with Atlas and Upstash, run migrations and first-admin setup, verify `/api/v1/health/ready`, all six crons, and rate limiting.
5. **TST-5 performance evidence.** The local readiness harness is not proof of the Atlas-tier API targets in REQUIREMENTS 4.3. Load-test main paths against the target deployment and record p95/p99.
6. **Finish the unreviewed-code pass.** Auth OTP/password-reset, billing/refund and public contact paths received another pass; still review registration/email verification, AI conversations/messages, staff access components and remaining admin flows. This is code review, not provider validation.
7. **Public website review (WEB-2..6).** Public links/placeholders and disclaimer placement were reviewed, and browser accessibility checks pass. Check factual claims, metadata and Lighthouse results; legal pages still need a lawyer's review.

**P1: external verification and owner decisions**

8. **Storage/provider validation.** Private Vercel Blob and TLS ClamAV paths are implemented, but require configured accounts/endpoints and malware-scan/download checks.
9. **Payment retention.** Audit-log retention is owner-confirmed at two years. Payment retention remains explicitly undecided and must be confirmed before purging financial records.
10. **Accessibility evidence.** Public-page/admin-login axe checks pass; verify the Admin Console workflows and both themes too.
11. **Development dependency advisories.** `npm audit --omit=dev` reports zero vulnerabilities. Full `npm audit` reports one moderate and two critical advisories in Vitest/tinypool; the suggested fix is a breaking Vitest major upgrade, so assess compatibility and update deliberately rather than forcing it.

**P2: optional polish**

- Replace dark-theme CSS overrides with design tokens.
- Consider code formatting and coverage thresholds.
- Consider a managed retry queue if notification volume grows (JOB-2).
- Add localization if the product needs more than English.

## 6. Cannot be verified without your accounts

MongoDB behavior (indexes, TTL, geo `$nearSphere`, transactions), Upstash rate limiting, Twilio, Resend, FCM, Razorpay, the AI provider, Vercel Cron, and real browsers. All provider code fails closed (`503`/disabled), but "fails closed" is not "works". Treat every provider as unverified until its sandbox run passes.

## 7. Owner deployment checklist

1. MongoDB Atlas cluster; set `MONGODB_URI`, `MONGODB_DB_NAME`. Allow Vercel egress.
2. Generate three random 32+ character secrets: `SESSION_SECRET`, `MFA_ENCRYPTION_KEY`, `OTP_HASH_SECRET`; and `CRON_SECRET` (24+). Store only in Vercel env vars.
3. Upstash Redis: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (required in production).
4. Set `NEXT_PUBLIC_APP_URL` to the final https URL.
5. Providers you want live: Twilio (`SMS_PROVIDER=twilio` + 3 values), Resend (`EMAIL_PROVIDER=resend` + 2 values), FCM (`PUSH_PROVIDER=fcm` + 3 values), Razorpay (3 values), AI (`AI_PROVIDER=openai` + key + model). Configure the webhooks: Razorpay `/api/v1/webhooks/razorpay`, Twilio status callback `/api/v1/webhooks/sms/twilio`, Resend `/api/v1/webhooks/email/resend`.
6. In Vercel, the crons from `vercel.json` run automatically; Vercel sends `Authorization: Bearer $CRON_SECRET`.
7. Run `npm run migrate`, then `npm run create-first-admin` once; sign in at `/admin-login`, enrol MFA, then create staff.
8. In Admin > VIP plans create the plan (price, interval, benefits) and open checkout only when ready. Until then the website says "to be announced".
9. Payment retention remains to be decided; the audit-log period is two years. Have the privacy policy and terms reviewed by a lawyer.

## 8. Known risks (accepted for now)

- Outbox delivery is at-least-once: after a crash a message can be sent twice.
- Razorpay webhooks have no timestamp (the provider does not send one); replay safety comes from event-id de-duplication.

## 9. Bugs found and fixed during the build (for the record)

Cron jobs were `POST` only so Vercel never ran them; check-in scheduler ignored grace and never alerted anyone; escalation returned early when SMS was off and never warned the owner; outbox lost items after a crash and could overwrite an acknowledgement; reconcile-payments marked orders paid without granting VIP; refunds could be sent twice; location "approximate" returned exact coordinates and any user could be a recipient; most user routes lacked CSRF protection and returned 500 on malformed ids; `migrate.ts` synced no indexes; `ai/status` exposed the provider; ₹49 was hard-coded in the website and API; security-events page was a placeholder that always returned nothing; admin search accepted raw regular expressions.

## 10. Prompt for the next AI or developer

> You are finishing the HumanSafety backend, Admin Console and public site. Read `STATUS.md`, `REQUIREMENTS.md` and `API.md` first. Work through `STATUS.md` section 5 in order, starting with P0. Follow the rules in section 3: TypeScript only, atomic state changes, audit every privileged action, never fake provider results, no hard-coded prices or secrets, regenerate `API.md` with `npm run docs:api`, and keep `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` green. After each item, update `STATUS.md` (change the status, add evidence). Do not mark a requirement Done until its Verify line has been run. Do not create other documentation files.
-

## 8. Update: SOS, hardware safety, automatic organization alerts, VIP

Added in this version (backend). Verified here: typecheck, lint, unit tests, production build. Not verifiable without real services: the items under "Needs your accounts / a real phone" in `SETUP_AND_HANDOFF.md`.

- Alerts are sent right after the SOS is created (`src/server/notifications/outbox.ts` + `after()`); previously they waited for a once-a-day cron. `vercel.json` now uses the intended schedules (outbox and device-event job every minute; sub-daily crons need Vercel Pro).
- Registered contacts always get an in-app recipient row, so they can read the alert and answer it: `GET /emergencies/incoming`, `GET /emergencies/incoming/{id}`, and the existing acknowledge route (G-02 closed). `contactUserId` is now returned for contacts (G-01), `GET /location-shares/incoming` added (G-04), Android push uses the `safety-alerts` channel (G-13).
- `POST /emergencies/{id}/updates` (live location during an SOS, G-03).
- Automatic organization SOS: `GET/PUT /sos-preferences`, `src/server/mobile/org-dispatch.ts`, new consent types `auto-sos` and `organization-auto-share`.
- Crash/fall: `autoConfirmAfterSeconds`, `POST /device-events/{id}/auto-confirm`, job `process-device-events`.
- VIP: `src/server/entitlements.ts`, `GET /profile/entitlements`, limits enforced in contacts, shares, families, invitations, assistant and exports. `POST /billing/subscriptions` returns `checkoutUrl` (Razorpay hosted page).
- Still open: G-05 (iOS push needs an APNs/Firebase path), G-07 (refund requests need a payments list), G-08..G-11 (organization team management, summary counts, request-more-info).

## 0.4 Stage 8: OpenStreetMap public emergency places (2026-12-06)

Implemented: `src/server/osm/overpass.ts` (Overpass queries for hospital, clinic, police, ambulance, fire station, petrol pump; 10-minute cache, in-flight de-duplication, 2-call concurrency cap, per-endpoint back-off, stale-while-down, identifying User-Agent), `src/server/osm/geocode.ts` (Nominatim manual search, 1.1 s global spacing, 24 h cache), `GET /api/v1/public/emergency-places`, `GET /api/v1/public/geocode`, external-listing reports on `POST /api/v1/public/emergency-directory/reports` (existing `organizationId` contract unchanged), `DirectoryReport` source fields, Admin report columns/filter, public `NearbyPlaces` section, and mobile `safety/nearby-places` screen. External results are always labelled not-verified and shown separately from admin-verified listings.

**Verified by running:** backend `tsc`, 229 unit tests pass (16 new OSM tests with mocked network), eslint clean on new files; mobile `tsc`, 96/96 tests pass on a re-run (one earlier full run had a single failure in the known order-dependent organization-applications test, which passes alone).

**NOT verified:** live Overpass/Nominatim responses (sandbox has no access to those hosts), Upstash rate limiting, MongoDB persistence of external reports, browser/device rendering. Default public Overpass endpoints are best-effort; use your own instance for production traffic. The in-memory cache is per serverless instance; the CDN `s-maxage` header provides the shared cache. Run `npm run migrate` is not required (no new indexes).

## 0.5 Stages 5-10 completion pass (2026-12-06)

Added: safe-place geofence arrival/leave alerts (`src/server/mobile/geofence.ts`, hooked into family location updates; recipients limited to people who got the place AND can see the owner's shared location; first reading silent, hysteresis, compare-and-set de-duplication); Twilio voice status webhook `POST /api/v1/webhooks/voice/twilio` with `StatusCallback` on outgoing calls (completed = provider-delivered, busy/no-answer/failed = failed, never "delivered" before completion); Admin "Family groups" (privacy-minimal, Administrator only, no locations) and Admin "Community support" page (reports, requests, supporters, blocks; reports were previously unreachable in the UI); voice channel filter in the notification admin; mobile in-app QR scanner (expo-camera) for family invitations; deep-linkable public place categories.

Verified by running: backend `tsc`, 264 tests pass (2 skipped need MongoDB), `next build` succeeds; mobile `tsc`, 102 tests pass, `expo export --platform android` bundles successfully. NOT verified: any live provider, MongoDB, Playwright e2e, iOS build, real devices, push delivery receipts (FCM exposes none: push stays "sent").
