# Production deployment checklist

Work top to bottom. Items marked **blocker** must be done before real users rely on SOS.

## 1. Backend environment (`HumanSafety-Next`)

Set these in the host (Vercel → Settings → Environment Variables), never in git. **Changing a variable only affects new
deployments: redeploy afterwards.**

**Required** (without these the application refuses database access and says which variable is missing):

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_APP_URL` | Exact public **https** origin, no trailing slash. If it is missing on Vercel the production domain is used automatically. |
| `MONGODB_URI`, `MONGODB_DB_NAME` | MongoDB Atlas, paid tier (M10+) for production. Pick the Atlas region next to the Vercel function region (India: Mumbai / `bom1`). Atlas → Network Access must allow `0.0.0.0/0` (Vercel has no fixed IPs). URL-encode special characters in the password (`@` → `%40`). |
| `SESSION_SECRET`, `MFA_ENCRYPTION_KEY`, `OTP_HASH_SECRET` | Three *different* random values, ≥ 32 chars: `openssl rand -base64 48`. |

**Strongly recommended** (the application runs without them but reports a warning in `npm run doctor` and `/api/v1/health/ready`):

| Variable | What happens without it |
|---|---|
| `CRON_SECRET` (≥ 24 chars) | Every scheduled job answers 401: SOS escalation, device safety-net and reminders never run. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limits use a MongoDB counter instead. Fine for small deployments; use Upstash when traffic grows (one DB write per limited request is saved). |
| Provider keys (`TWILIO_*`, `RESEND_*`, `FCM_*`, `RAZORPAY_*`, `BLOB_*`/`CLAMAV_*`) | Only the feature that needs the provider stops working. |
| `ERROR_WEBHOOK_URL` | Optional Slack/Discord/Teams webhook: alert on API 5xx, database outage, failed job, index failure (max one per kind per 10 min). |
| `EXTRA_ALLOWED_ORIGINS` | Comma-separated extra origins allowed to sign in from a browser (a second custom domain). |

Values with surrounding quotes, trailing spaces or empty strings (copied from `.env.example`) are normalised; an invalid
value is ignored and listed by name instead of crashing the app. `DEV_FIXED_OTP` must stay unset.

### Check an environment in one command

```bash
vercel env pull .env.local --environment=production   # or fill .env.local by hand
npm run doctor -- --url https://your-domain           # add --fix-indexes to build indexes now
```

It prints, without revealing any secret: missing/placeholder variables, whether MongoDB is reachable (and why not: wrong
password, Atlas Network Access, DNS, TLS), index status, Redis status, and what the deployed `/api/v1/health/ready`
reports. You can also call it yourself: `curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/v1/health/ready`.

### "Only the static pages work / services unavailable"

| Symptom | Cause | Fix |
|---|---|---|
| `/api/v1/health/ready` shows `missing: SESSION_SECRET` (or another name) | Variable missing, shorter than 32 characters, or a placeholder | Set it, redeploy |
| ready shows `database (network)` | Atlas Network Access blocks Vercel, or the cluster is paused | Allow `0.0.0.0/0`, resume the cluster |
| ready shows `database (auth)` | Wrong DB user/password, or unencoded special characters | Recreate the DB user, URL-encode the password |
| ready shows `database (dns)` / `(config)` | Host typo or malformed `MONGODB_URI` | Copy the string again from Atlas → Connect → Drivers |
| Everything worked, then variables were changed | Old deployment still running | Redeploy |
| Logs | Search the host logs for `"level":"error"`; every line has `scope`, `cause` and a `hint` | |

## 2. Database

Indexes are built **automatically** in the background on the first request of a deployment and rebuilt whenever the
schema changes (missing indexes only; nothing is dropped). `npm run migrate` additionally reconciles/drops stale indexes
and is still the right tool for deliberate maintenance. Build status is shown in `npm run doctor` and the detailed
readiness response. If a unique index cannot be built because duplicate data already exists, the affected model is named
there; fix the data and run `npm run doctor -- --fix-indexes`.

```bash
cd HumanSafety-Next
npm run create-first-admin # one-time; then enable MFA on that account
```

## 3. Scheduled jobs — **blocker**

`vercel.json` runs each job **once a day** so it works on Vercel Hobby. That is **not enough** for:
`process-emergency-escalations`, `process-device-events` (the "phone destroyed during countdown" safety net),
`process-notification-outbox` and `check-in-scheduler`. They must run every few minutes.

Pick one:

1. **Vercel Pro**: change those schedules in `vercel.json` to `* * * * *` (or `*/2 * * * *`).
2. **Free, included**: `.github/workflows/scheduled-jobs.yml` calls them every 5 minutes. Add repository secrets
   `APP_URL` and `CRON_SECRET`. GitHub may delay scheduled runs under load.
3. **Best on free**: an external 1-minute scheduler (e.g. cron-job.org) calling
   `GET {APP_URL}/api/v1/jobs/<name>` with header `Authorization: Bearer $CRON_SECRET`.

Jobs are single-flight (`JobLock`), so combining the options is safe. Check the Admin Console job status page after
deploying and confirm `lastFinishedAt` advances.

## 4. Provider checks that need real accounts

Run each once against production-like credentials: real SMS (Twilio, DLT sender/template), real push (FCM), Razorpay test
checkout + webhook, ClamAV scan of an upload, Resend delivery from the verified domain.

## 5. Mobile release (`HumanSafety-Mobile`)

- Replace both `https://REPLACE-WITH-…` URLs in `eas.json`.
- `APP_ID` / `APP_SCHEME` must match the final bundle id; `APP_SCHEME` must equal the backend `APP_SCHEME`.
- App version is `1.0.0` in both `app.config.ts` and `package.json`; bump both for each store release.
- Supply `google-services.json` (Android push) through `GOOGLE_SERVICES_JSON`, never commit it.
- Build with `eas build` (development client or release; **not Expo Go**).
- Play Store / App Store: in-app disclosure for foreground-service location, and check billing rules for selling VIP via
  Razorpay.
- Test on real phones: SOS countdown + send, volume-button gesture, protection mode with battery optimization excluded,
  crash/fall thresholds (expect false alarms), contact receiving an alert.

## 6. Backups and monitoring

See [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md). Do this before real users: Atlas continuous backup, one tested restore,
`ERROR_WEBHOOK_URL`, an uptime monitor on `/api/v1/health/ready`.

## 7. Final gate

```bash
cd HumanSafety-Next   && npm run typecheck && npm run lint && npm test && npm run build && npm audit --omit=dev
cd HumanSafety-Mobile && npm run verify && npm run bundle:android
npm run test:integration   # in HumanSafety-Next, with MONGODB_TEST_URI set to a throwaway database
```
