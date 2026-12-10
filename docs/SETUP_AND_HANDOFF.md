# HumanSafety: setup and handoff

Two projects, one backend:

| Folder | What it is |
|---|---|
| `HumanSafety-Next/` | Next.js (TypeScript): public website, Admin Console and the whole API (`/api/v1`). No separate Node/Express server and no Python. |
| `HumanSafety-Mobile/` | Expo React Native (TypeScript): the app for normal users, VIP users and organization staff (hospital, ambulance, police / help desk). |

## What this version adds

- **SOS that cannot be lost.** Hold-to-send button, 15-second default loud countdown (configurable from 3–30 seconds, cancellable, with Send now), location included by default, offline outbox (same Idempotency-Key on retry, so never two alerts).
- **Automatic SOS to organizations the person allowed** (nearest allowed one of each type, inside their radius, with only the data they chose). Never to anyone not on their list. Not emergency-service dispatch.
- **Hardware SOS:** 3 quick volume-button presses, optional hard shake. Every trigger opens the countdown first.
- **Crash and fall detection** on the phone (motion sensors only, no microphone). It asks "Are you OK?" with an alarm. If the person turned on automatic alerts and does not answer, the alert goes out at the deadline, sent by the phone and, as a safety net, by a server job.
- **Protection mode** (opt-in): Android foreground service with a visible notification, so detection and the volume gesture keep working with the screen off.
- **Contacts can respond:** incoming alerts list, live location during an active SOS, one-tap seen / safe / needs help.
- **Emergency share page.** Each SOS creates a 256-bit random, 24-hour bearer link sent to consenting trusted contacts in the notification body. The public page refreshes the latest shared location every 15 seconds, shows a clear non-dispatch disclaimer, stores only a token hash, and is revoked when the SOS is cancelled or resolved. Set `NEXT_PUBLIC_APP_URL` to the final HTTPS origin for working links.
- **Alerts are sent immediately** (previously they waited for a once-a-day cron).
- **VIP with real limits** (`HumanSafety-Next/src/server/entitlements.ts`): more trusted contacts, more organizations, longer location shares, more families, more assistant messages, more exports, a custom SOS message, priority support. Essential safety is identical for everyone.
- **Family safety controls.** Optional family location sharing, SOS/check-in alert opt-ins, selected-recipient safe places and foreground-only journeys use separate consent and recipient selection. Family membership alone never grants location access; no background location is requested.
- **Public Emergency Directory.** `/emergency-directory` searches only admin-verified Organization records, supports nearby/type filters, call links, OpenStreetMap maps and issue reports. Reports are rate-limited, store a keyed IP fingerprint instead of the raw address, appear in the Admin Organizations review tabs and follow retention cleanup. Listings may be stale and are not dispatch.

## Backend setup

1. `cd HumanSafety-Next && npm ci`, copy `.env.example` to `.env.local` and fill it in (MongoDB, the three secrets, `CRON_SECRET`).
2. Set `NEXT_PUBLIC_APP_URL` to the exact public HTTPS origin. This is also used to construct the short-lived emergency-share links.
3. **Email:** for local testing, run `npm run email:setup-ethereal` in `HumanSafety-Next`, then restart the backend. It creates a temporary Ethereal test inbox and stores credentials in ignored `.env.local`; after a message is sent, open the Ethereal preview URL printed in the backend terminal. Ethereal captures messages and does not deliver them to real recipients. For production, use `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and a `RESEND_FROM_EMAIL` on a verified Resend domain. Set production values in the deployed backend environment.
4. **SMS** (alerts to external contacts): `SMS_PROVIDER=twilio` plus Twilio keys. For India you normally need DLT registration of the sender and template with your provider; confirm with them. Without SMS, only registered contacts (in-app + push) are alerted.
5. **Push:** create a Firebase project, set `PUSH_PROVIDER=fcm`, `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`. Android is wired end to end. iOS push still needs an APNs/Firebase path (gap G-05).
6. **Scheduled jobs:** `vercel.json` lists them. The outbox job and `process-device-events` run **every minute**; Vercel runs sub-daily crons only on a paid plan. On a free plan use an external scheduler that calls each `/api/v1/jobs/<name>` with `Authorization: Bearer $CRON_SECRET`. Without `process-device-events` running, the "phone was destroyed during the countdown" safety net does not work (the phone-side path still does).
7. **VIP payments:** Razorpay keys and webhook (`/api/v1/webhooks/razorpay`). Create recurring plans in the Admin Console with a Razorpay plan id. Mobile uses hosted subscription checkout; verify store billing rules before distribution. One-time mobile checkout is not enabled.
8. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; then deploy (Vercel or any Node host). The backend package does not define an `npm run verify` script.

## Mobile setup

1. `cd HumanSafety-Mobile && npm ci`, copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_BASE_URL` (HTTPS) and `EXPO_PUBLIC_EMERGENCY_NUMBER`.
2. Android push: put your `google-services.json` in the project root (or set `GOOGLE_SERVICES_JSON`).
3. **Use a development or release build, not Expo Go.** The volume-button gesture, protection mode and the siren need native modules: `npx expo run:android` (or `eas build`).
4. `npm run verify` runs typecheck, lint and tests.

## What was verified here, and what was not

> **Newer results:** see [SECURITY.md](SECURITY.md) (2026-12-09 review: 280 backend / 115 mobile tests, zero lint warnings, production audit clean) and [DEPLOYMENT.md](DEPLOYMENT.md). The figures below are from the earlier 2026-12-06 run.


Latest verification run (2026-12-06; exact details are also in
`docs/STATUS.md`):

- Backend: `npm run typecheck`, full test suite (213 passed; 2 MongoDB tests
  skipped), API-doc test and production build passed. Full lint has no errors
  and 11 pre-existing unused-import warnings.
- API contract: generated API docs and mobile route snapshot match at 180 route
  handlers / 231 method-path operations; mobile endpoint-map tests passed as
  part of the full suite.
- Mobile: `npm run typecheck`, full Jest suite (91/91), and Android/iOS Expo
  exports passed. Full lint has no errors and 1 pre-existing unused-import
  warning. React Query `act()` warnings remain in existing tests.
- Public directory: production build includes `/emergency-directory`, and the
  built page returned HTTP 200 in a local browser check. The directory API
  correctly failed closed with HTTP 429 because this environment has no
  configured production Upstash rate-limit credentials; database-backed
  listing/report behavior is not verified here.
- The mobile endpoint-map contract test exposed a Windows-only path-normalizing
  assertion; it was fixed and the focused suite now passes.
- Peer-support mobile tests verify that pending requests do not show phone
  numbers and accepted requests display a number only when the server returns
  one. Backend policy tests cover coarse distance bands, consent-based phone
  disclosure and consent withdrawal.
- `npm ci` reported 5 backend and 26 mobile advisories. Production-only audit
  reports one critical backend `cross-spawn` advisory and mobile `glob` /
  `minimatch` advisories. No dependency upgrades were made during Stage 1.

The latest backend build and unit suite pass, but this is not a
production-readiness declaration.

**Not verifiable without real accounts or a real phone. Test these before you rely on the app:**

1. A real SOS to a real phone number (Twilio) and a real push (FCM): delivery and timing.
2. Volume-button gesture and protection mode on your phones. Some manufacturers stop background apps; exclude HumanSafety from battery optimization.
3. Crash/fall thresholds with real movement. They are conservative defaults, not calibrated on real crashes. Expect false alarms; the app learns from "I am OK" answers.
4. Automatic organization SOS end to end: an organization staff account on a second phone receives and answers the request.
5. Server deadline job: arm an automatic alert, switch the phone off, and confirm the alert still goes out.
6. VIP checkout and webhook with Razorpay test keys.
7. The MongoDB integration tests (`tests/integration`) are skipped unless `MONGODB_TEST_URI` is set.

## Limits you should know about

- **iPhone:** apps cannot read the volume buttons in the background, so on iOS the volume gesture works only while the app is running. Shake, detection and protection mode rely on the iOS "location" background mode and are not equivalent to Android's.
- **Play Store / App Store:** protection mode (foreground service with location) and automatic emergency messaging need a clear in-app disclosure and a store review. Selling VIP through Razorpay's web page for features inside the app may conflict with store billing rules depending on how you distribute; check before publishing.
- **Detection is best effort.** It can miss real events and trigger on dropped phones. It does not replace calling the local emergency number, and the app says so.
- **Not emergency-service dispatch.** Organizations may accept, decline or never see a request.
