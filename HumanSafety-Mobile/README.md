# HumanSafety Mobile (Android + iOS)

One React Native app (Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6, Expo Router) with two role-based experiences:
**Individual / Family** and **Organization Staff**. It talks only to the existing HumanSafety Next.js backend (`/api/v1`).
Read **`docs/API_AUDIT.md` first**: it lists what the backend supports, and the exact gaps the app does *not* paper over.

## Run
```bash
cp .env.example .env        # set EXPO_PUBLIC_API_BASE_URL to your backend ORIGIN (HTTPS)
npm install
npm run verify              # typecheck + lint + tests
npx expo start              # Expo Go runs core screens; volume-button SOS and push/location need a dev build
```
Native builds: `npx eas build -p android --profile preview` / `-p ios --profile preview` (needs your Expo account, Apple/Google
credentials, `APP_ID`, and for Android push a `google-services.json` via `GOOGLE_SERVICES_JSON`). Replace the
`REPLACE-WITH-*` URLs in `eas.json`. Custom Android builds need a restricted Google Maps key supplied as
`GOOGLE_MAPS_API_KEY`; iOS Google Maps can use `IOS_GOOGLE_MAPS_API_KEY`.

Trusted-contact email invitations and SOS email updates require the backend's Resend configuration
(`EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`) and a public HTTPS `NEXT_PUBLIC_APP_URL`.
Recipients must accept the emailed invitation before SOS details can be emailed to them.

Profile photos are JPEG, PNG or WebP images up to 4 MB. The backend uploads them to ImageKit using the server-only
`IMAGEKIT_PRIVATE_KEY` and `IMAGEKIT_URL_ENDPOINT`; mobile clients read the photo through the authenticated profile API.

## How it works
* **One login.** Phone + password (`POST /auth/login`) for everyone. After sign-in the app calls `GET /org/memberships`;
  the *server* decides which workspaces exist. Organization staff pick an org (if several); an unverified org shows a blocked
  state. Local role strings are never trusted for access. The server re-checks every call.
* **Tokens.** Access token in memory only; rotating refresh token in the OS keystore (`expo-secure-store`). Refresh is single-flight
  (reuse of a refresh token revokes the session). A network failure never signs the user out. Requests send no cookies.
* **Safety-critical writes** (SOS, help requests) use a per-intent `Idempotency-Key`; an unknown outcome is shown as "not confirmed",
  never as sent or failed, and retry reuses the same key.
* **Location** is foreground-only (no background permission, no foreground service). Incoming family/SOS shares show an in-app map and refresh while tracking is enabled; sharing stops when the app leaves the screen and the UI says so.
* **Privacy.** Query cache is memory-only and cleared on logout/workspace switch. No address-book access. No analytics SDK.

## Layout
`src/app` routes (`(auth)`, `(user)`, `(organization)`) · `src/api` (endpoint map, client, typed services) · `src/features` ·
`src/components/ui` · `src/localization` (typed keys; EN complete, HI core journeys) · `src/theme` · `tests`.

## Scripts
`typecheck` · `lint` · `test` · `routes:snapshot <backend-dir>` (regenerate the backend route snapshot) · `assets` (regenerate icons) ·
`bundle:android` / `bundle:ios` (JS bundle export) · `doctor`.

## Not verifiable in CI/sandbox (do these on your side)
Real-device push (FCM), SMS delivery, store builds/signing, TestFlight/Play internal testing, TalkBack/VoiceOver walk-through,
Hindi copy review by a native speaker, and a run against your *staging* backend with real data.


## Safety features (this version)

Hold-to-send SOS with a cancellable countdown and offline outbox, volume-button and shake SOS, crash and fall detection with automatic alert (opt-in), protection mode (foreground service), automatic SOS to organizations the person allowed, incoming alerts for contacts, VIP entitlements. Code lives in `src/safety/`; screens in `src/app/(user)/safety/` and `src/app/(user)/sos/`. See `../SETUP_AND_HANDOFF.md` for setup and for what still needs a real phone.
