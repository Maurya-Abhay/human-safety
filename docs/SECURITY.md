# Security and performance review

Review date: 2026-12-10. Scope: both projects, static review of all API routes, black-box probing of a production build, and
tests against a **real MongoDB 8** (integration tests, authorization sweep, backup/restore round trip). **Not** covered
(no provider accounts or devices): provider delivery, load testing, device behavior, third-party penetration testing.

## What was verified

| Area | Result |
|---|---|
| Hard-coded secrets | None found (pattern scan of the whole tree; `.env*` ignored, only `*.example` committed). |
| Security headers | HSTS (preload), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, CSP on every page; Admin pages get a per-request nonce CSP + `no-store`. `X-Powered-By` removed. |
| CSRF | Cross-origin or cookie-without-Origin mutations → 403 (probed). Native Bearer clients unaffected. |
| Auth | Every route uses `userContext` / admin / org context, a cron secret (timing-safe), or a provider signature (Razorpay HMAC, Twilio HMAC). 37 routes without a context helper were reviewed individually: login/OTP/reset, public read endpoints, health, jobs. |
| Cron endpoints | 401 without or with a wrong secret (probed). |
| Rate limiting | Auth, OTP, contact, directory, geocode, application and public-token routes limited; fails **closed** in production if Redis is missing. Authenticated writes are limited per user. |
| Input handling | Zod validation on bodies; ObjectId validation on params; regex search input is escaped; error responses never leak internals (`INTERNAL_ERROR` envelope). |
| Mobile | Refresh token only in OS keystore, `allowBackup: false`, no microphone / background-location / storage permissions, no `console.log`. |
| Authorization (IDOR) | `npm run security:seed` + `security:sweep` (also in CI): 77 endpoints, 86 attempts as another user / non-owner family member / anonymous: **0 succeeded, 0 leaked the owner's data, no record changed, owner positive controls all passed**, and a foreign record answers exactly like a non-existent one (no existence oracle). |
| Real database | Integration tests: every index builds on an empty database, unique constraints enforced, MongoDB rate limiter is atomic under 40 parallel calls. |
| Backup | Encrypted dump, checksum, restore into a new database: identical documents and indexes; wrong passphrase / corruption rejected. |
| Tests | Backend unit + 8 integration tests, mobile 115 tests, 0 type errors, 0 lint warnings in both (counts in the CI log). |

## Changes made in this review

1. **Anonymous requests no longer touch the database.** `userContext`/`getSession` connected to MongoDB *before* checking
   for a token, so token-less floods cost a DB connection and returned 500 if the DB was down. They now return 401 first.
2. **Public static endpoints are CDN-cacheable** (`config`, `faq`, `pricing`, `plans`, `maintenance`, `app-release`,
   `organization-categories`); previously every response was `no-store` and the maintenance banner queried MongoDB on every
   public page view. Credentialed requests and everything else stay `no-store` (covered by `tests/unit/proxy-cache.test.ts`).
3. **~1 MB (gzip) removed from `/organizations`.** `pdfmake` + fonts are now loaded only when "download PDF" is clicked.
4. **Mobile polling stops in the background.** React Query's focus manager was not wired to `AppState`, so every
   `refetchInterval` kept polling with the app backgrounded (battery, data, server load).
5. CI moved to the repository root (it was inside `HumanSafety-Next/.github`, which GitHub ignores) and now covers mobile,
   browser tests and secret scanning; `npm audit` gates production dependencies only.
6. `API.md` / `STATUS.md` / `REQUIREMENTS.md` moved to `docs/` earlier but scripts/tests still pointed at the old path
   (`api-docs` test failed); repaired. `typecheck` now runs `next typegen` first so a fresh clone passes.
7. Removed 11 unused imports/dead constants, build artifacts (`tsconfig.tsbuildinfo`), added a root `.gitignore`.
8. Added `scheduled-jobs.yml` (see DEPLOYMENT.md §3).

## Second round (production-readiness)

9. **The "only static pages work / services unavailable" outage.** With `CRON_SECRET` or Upstash missing, every database
   request returned HTTP 500 and nothing was logged (errors were logged as just `"Error"`, some swallowed by `catch {}`).
   Now: only `MONGODB_URI`, the three secrets and an https app URL are blocking; everything else is a warning; rate
   limiting falls back to MongoDB; env values are normalised and one bad value can no longer crash the app at import;
   every failure is logged as one JSON line with `scope`, `cause` and a fix `hint`; `/api/v1/health/ready` (with the
   cron bearer token) and `npm run doctor` name the exact problem; the maintenance banner no longer shows a false
   "service unavailable".
10. **Indexes were never built on Vercel** (`autoIndex` is off in production and nothing ran `migrate`): slow queries, and
    unique constraints (one account per phone, single-run job lock) were not enforced. They are now built automatically,
    once per schema version.
11. **Two unique indexes never existed** (peer-support one-active-request, refund one-open-per-payment) because of an index
    name clash with a field-level index. Fixed with explicit names and covered by a real-database test.
12. CSRF origin check now uses one resolver that knows the Vercel project domains and `EXTRA_ALLOWED_ORIGINS`, so a missing
    `NEXT_PUBLIC_APP_URL` can no longer make every browser sign-in fail with 403.
13. Optional operator alerts (`ERROR_WEBHOOK_URL`), `instrumentation.ts` error hook, backup/restore scripts and runbook.

## Residual risks and decisions for the owner

- **Cron frequency** is the biggest operational risk: see DEPLOYMENT.md §3.
- **Public-page CSP allows `'unsafe-inline'` scripts.** Required for static, CDN-cached pages (a nonce forces dynamic
  rendering). Acceptable because those pages have no accounts or user content; Admin and API use strict policies.
- **Dependency advisories.** Backend production dependencies: 0. Backend `npm audit` (including dev): `vitest`/`tinypool`
  chain, development only, never shipped. Mobile: 23 moderate advisories (`minimatch`, `glob` via Jest/Expo build tooling),
  not part of the app bundle. Do **not** run `npm audit fix --force` on mobile: it proposes downgrading Expo to SDK 52.
  Re-check after each Expo SDK upgrade.
- **Unauthenticated regex on `contactPhone`** (organization applications) is a collection scan; fine at current volume,
  add a normalized phone field + index if the collection grows large.
- **Not verified here:** provider delivery (SMS, push, email, payments, antivirus), crash/fall calibration, iOS push, store-policy
  review, load test, an external penetration test. Run `npm run test:load:local` and the real-device list in SETUP_AND_HANDOFF.md.
- **Rate-limit fallback** (MongoDB fixed window) allows a short burst up to 2x at a window boundary and costs one database write
  per limited request; configure Upstash for higher traffic.
- **Sweep coverage** is the user-owned routes listed in `scripts/security/idor-sweep.mjs`; add new owned resources to it.
