# HumanSafety

Personal-safety platform: SOS with countdown and offline outbox, crash/fall detection, trusted contacts, family safety,
organization (hospital / ambulance / police help-desk) workflows, public emergency directory and an Admin Console.
It is **not** an emergency-dispatch service; the apps say so everywhere.

| Folder | What it is |
|---|---|
| [`HumanSafety-Next/`](HumanSafety-Next) | Next.js 16 (TypeScript): public website, Admin Console and the whole API (`/api/v1`). MongoDB + Upstash Redis. |
| [`HumanSafety-Mobile/`](HumanSafety-Mobile) | Expo / React Native app for users, VIP users and organization staff. |
| [`docs/`](docs) | All documentation. Start at [`docs/README.md`](docs/README.md). |
| [`.github/workflows/`](.github/workflows) | CI (backend, mobile, browser tests, secret scan) and the scheduled-jobs runner. |

## Quick start

```bash
# Backend + website
cd HumanSafety-Next
npm ci
cp .env.example .env.local        # fill MongoDB + secrets, see docs/DEPLOYMENT.md
npm run doctor                     # checks env + database, explains every problem
npm run create-first-admin
npm run dev                        # http://localhost:3000

# Mobile (needs a dev build, not Expo Go)
cd ../HumanSafety-Mobile
npm ci
cp .env.example .env               # EXPO_PUBLIC_API_BASE_URL=https://...
npx expo run:android
```

## Checks (same as CI)

```bash
cd HumanSafety-Next   && npm run typecheck && npm run lint && npm test && npm run build
cd HumanSafety-Mobile && npm run verify
```

Before going live read [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md), [`docs/BACKUP_AND_RECOVERY.md`](docs/BACKUP_AND_RECOVERY.md) and [`docs/SECURITY.md`](docs/SECURITY.md).
