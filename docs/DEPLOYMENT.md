
# 🚀 HumanSafety Deployment Guide

This guide explains how to configure, build, deploy, and verify HumanSafety across the Next.js backend, public website, Admin Console, and Expo mobile application.

> [!IMPORTANT]
> HumanSafety is NOT an emergency-dispatch service. Deployment and notification delivery do not guarantee emergency rescue, dispatch, or immediate response.

## 1. 🏗️ Deployment Architecture

HumanSafety uses a centralized backend serving multiple client applications.

```text
              Git Repository
                    |
                    v
              CI Verification
                    |
          +---------+---------+
          |                   |
          v                   v
      Next.js Build        Expo Build
          |                   |
          v                   v
     Backend / Web        Android / iOS
          |
          v
       /api/v1
          |
     +----+----+
     |         |
     v         v
  MongoDB    Upstash
   Atlas      Redis
     |
     v
 External Providers
 Twilio / Resend / FCM
 Razorpay / ImageKit
```

## 2. 📋 Prerequisites

Before deployment, prepare:

- Node.js and npm.
- Git repository access.
- MongoDB Atlas database.
- Upstash Redis account.
- HTTPS backend domain.
- Hosting account for Next.js.
- Expo account for mobile builds.
- Android and Apple developer credentials for store distribution.

External provider accounts are required only for the integrations being enabled.

## 3. 🌐 Backend & Website Setup

Navigate to the backend:

```bash
cd HumanSafety-Next
npm ci
```

Create the environment file:

```bash
cp .env.example .env.local
```

Configure the required database and application secrets.

Run environment checks:

```bash
npm run doctor
```

Create the initial administrator:

```bash
npm run create-first-admin
```

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Enable MFA for the initial administrator after signing in.

## 4. 🔐 Environment Configuration

Configure environment variables according to `.env.example`.

### Core Backend Configuration

```env
NODE_ENV=production
MONGODB_URI=
MONGODB_DB_NAME=humansafety
SESSION_SECRET=
MFA_ENCRYPTION_KEY=
OTP_HASH_SECRET=
CRON_SECRET=
```

### Redis Configuration

```env
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

### Notification Providers

```env
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=

EMAIL_PROVIDER=resend
RESEND_API_KEY=
RESEND_FROM_EMAIL=
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### Payment Configuration

```env
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

### File Storage

Configure the storage provider and credentials required by the actual backend implementation.

For example, ImageKit:

```env
IMAGEKIT_PRIVATE_KEY=
IMAGEKIT_URL_ENDPOINT=
```

**Security Rules:**
- Use unique high-entropy secrets.
- Keep private keys server-side.
- Never commit `.env.local`.
- Never expose database credentials to clients.
- Keep `DEV_FIXED_OTP` unset in production.

Refer to the backend `.env.example` for the complete supported configuration. Do not invent or enable unsupported environment variables.

## 5. 🗄️ Database Deployment

### MongoDB Atlas

1. Create a production database.
2. Configure database access credentials.
3. Restrict network access.
4. Configure the production connection string.
5. Verify database connectivity.
6. Enable continuous backups.
7. Test database restoration.

### Redis

Configure Upstash Redis for:

- API rate limiting.
- Temporary operational state.
- Distributed coordination where implemented.

Production rate limiting must fail closed if the required limiter is unavailable.

## 6. 📱 Mobile Application Deployment

Navigate to the mobile project:

```bash
cd HumanSafety-Mobile
npm ci
cp .env.example .env
```

Set the production backend origin:

```env
EXPO_PUBLIC_API_BASE_URL=https://your-backend-domain.com
```

The URL must point to the backend origin, not an individual API endpoint.

### Start Development

```bash
npx expo start
```

### Android Preview Build

```bash
npx eas build -p android --profile preview
```

### iOS Preview Build

```bash
npx eas build -p ios --profile preview
```

### Production Builds

```bash
npx eas build -p android --profile production
npx eas build -p ios --profile production
```

Production builds require the appropriate Expo, Apple, and Google credentials.

### Native Configuration

Before building:

- Replace `REPLACE-WITH-*` URLs in `eas.json`.
- Configure `APP_ID`.
- Configure Android `google-services.json` using `GOOGLE_SERVICES_JSON` where required.
- Configure Google Maps keys where required.
- Verify Android and iOS permissions.
- Configure push notification credentials.

Some features, including volume-button SOS and native device events, require development or production builds rather than Expo Go.

## 7. ⚙️ Scheduled Jobs

Configure scheduled jobs using Vercel Cron or an external scheduler.

| Job | Recommended Frequency |
|---|---|
| `process-notification-outbox` | Every 1 minute |
| `process-device-events` | Every 1 minute |
| `check-in-scheduler` | Every 5 minutes |
| `process-emergency-escalations` | Every 5 minutes |
| `reconcile-payments` | Every 15 minutes |
| `expire-sessions-and-tokens` | Hourly |
| `purge-expired-data` | Daily at 03:00 UTC |

All scheduled job requests require:

```http
Authorization: Bearer YOUR_CRON_SECRET
```

Verify that jobs execute successfully and update their execution status.

See [OPERATIONS.md](OPERATIONS.md) for detailed scheduling and monitoring instructions.

## 8. 🔔 External Service Configuration

| Provider | Purpose |
|---|---|
| Twilio | SMS and voice notifications |
| Resend | Email invitations and alerts |
| Firebase FCM | Push notifications |
| Razorpay | Payments and subscriptions |
| ImageKit | Profile image storage |
| OpenStreetMap | Map display |
| Nominatim | Location lookup |

Configure provider credentials, webhook URLs, and signatures on the backend.

### Email Requirements

For trusted-contact invitations and SOS email updates:

- Configure Resend.
- Set `EMAIL_PROVIDER=resend`.
- Configure `RESEND_API_KEY`.
- Configure `RESEND_FROM_EMAIL`.
- Set a public HTTPS `NEXT_PUBLIC_APP_URL`.

Trusted contacts must accept their email invitations before SOS details can be emailed to them.

## 9. 🧪 Pre-Deployment Verification

### Backend

```bash
cd HumanSafety-Next

npm run typecheck
npm run lint
npm test
npm run build
npm run doctor
```

### Mobile

```bash
cd HumanSafety-Mobile

npm run verify
```

### API Documentation

```bash
cd HumanSafety-Next
npm run docs:api
```

Do not deploy if required checks fail.

## 10. ❤️ Production Health Checks

Verify the deployed backend:

```text
https://your-domain.com/api/v1/health/ready
```

Monitor:

- Backend availability.
- MongoDB connectivity.
- Redis availability.
- Authentication and session handling.
- API error rates.
- Notification processing.
- Scheduled job execution.
- Webhook failures.
- Payment reconciliation.
- Backup completion.

## 11. 🛡️ Production Security Checklist

- [ ] HTTPS enabled.
- [ ] Production secrets configured.
- [ ] Database access restricted.
- [ ] Redis credentials secured.
- [ ] Admin MFA enabled where required.
- [ ] Organization authorization verified.
- [ ] Webhook signatures validated.
- [ ] Rate limiting operational.
- [ ] Cron authentication enabled.
- [ ] CORS and Origin rules reviewed.
- [ ] Backups enabled.
- [ ] Restore drill completed.
- [ ] Error monitoring configured.

## 12. 🚨 Real-Device Testing

Before public release, verify:

- [ ] Android application installation.
- [ ] iOS application installation.
- [ ] Login and refresh-token rotation.
- [ ] SOS countdown and cancellation.
- [ ] Offline outbox and retry behavior.
- [ ] Push notification delivery.
- [ ] SMS and email delivery.
- [ ] Foreground location sharing.
- [ ] Trusted-contact invitations.
- [ ] Organization case workflows.
- [ ] TalkBack and VoiceOver accessibility.
- [ ] Hindi localization.
- [ ] Crash and fall detection consent.

Automated tests cannot replace real-device testing.

## 13. 🔄 Release & Rollback

Recommended release process:

1. Complete code review.
2. Run automated verification.
3. Deploy backend changes.
4. Verify database compatibility.
5. Check health endpoints.
6. Test authentication and critical workflows.
7. Build and distribute mobile applications.
8. Monitor errors and background jobs.

For rollback:

- Restore the previous compatible application deployment.
- Revert incompatible code changes.
- Restore database backups only when necessary.
- Verify data integrity before reopening affected workflows.

Avoid destructive database changes without a verified recovery plan.

---

## 🎯 Deployment Goal

Deliver a secure and reliable HumanSafety platform across:

- 🌐 Public Website.
- 🖥️ Admin Console.
- 📱 Android Application.
- 🍎 iOS Application.
- 🔌 Centralized Backend API.
- 🗄️ Database and Infrastructure.

**HumanSafety — Secure Deployment. Reliable Infrastructure. Privacy-First Safety Coordination.**

*HumanSafety does not replace official emergency services or guarantee emergency dispatch or rescue.*
