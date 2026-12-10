
# 🛡️ HumanSafety

**A Privacy-First Personal Safety & Emergency Coordination Platform**

HumanSafety is a multi-client safety platform designed to connect individuals, families, and verified organizations through a centralized backend, mobile applications, public website, and role-based Admin Console.

It provides SOS alerts, family safety, trusted contacts, location sharing, organization coordination, and a public emergency directory.

> [!IMPORTANT]
> **Safety Notice:** HumanSafety is NOT an emergency-dispatch service. Notifications, SOS delivery states, and organization directory listings do not guarantee emergency response, dispatch, or rescue. Always contact official emergency services when immediate assistance is required.

---

## 🌟 Key Features

### 📱 Individual & Family Safety
- SOS with cancellable countdown.
- Offline SOS outbox and idempotent retries.
- Crash and fall detection with opt-in automatic alerts.
- Trusted contacts and family groups.
- Safety check-ins and reminders.
- Foreground-only location sharing.
- Incoming emergency alerts.
- Peer support and organization assistance requests.
- VIP plans and privacy controls.

### 🏢 Organization Coordination
- Verified hospitals, ambulances, and police/help desks.
- Organization applications and verification.
- Incoming assistance requests.
- Case acceptance, rejection, and status updates.
- Availability and capacity management.
- Authorized operational location updates.

### 🖥️ Admin Console
- Administrator, Support, Organization Reviewer, and Moderator roles.
- Permission-based resource management.
- Organization verification.
- User support and incident moderation.
- Audit logs and CSV exports.
- Administrative security controls.

### 🌐 Public Website
- Public information and legal pages.
- Pricing and contact forms.
- Organization applications.
- Emergency directory.
- Short-lived emergency sharing pages.

---

## 🏗️ System Architecture

HumanSafety uses one centralized Next.js backend connected to multiple clients and shared infrastructure.

```text
                 HUMANSafety PLATFORM
                         |
          +--------------+--------------+
          |              |              |
          v              v              v
     Mobile App     Public Website   Admin Console
     Expo / RN         Next.js         Next.js
          |              |              |
          +--------------+--------------+
                         |
                         v
                  /api/v1 Backend
                    Next.js 16
                         |
              +----------+----------+
              |                     |
              v                     v
          MongoDB Atlas        Upstash Redis
              |
              v
       External Integrations
       Twilio / Resend / FCM
       Razorpay / ImageKit
       OpenStreetMap
```

### Technology Stack

| Layer | Technology |
|---|---|
| Backend | Next.js 16 |
| Web | Next.js |
| Mobile | Expo SDK 58 |
| Mobile Framework | React Native 0.88 |
| Language | TypeScript 6 |
| UI Runtime | React 19.3 |
| Navigation | Expo Router |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Rate Limiting | Upstash Redis |
| Validation | Zod |
| Push Notifications | Firebase FCM |
| SMS / Voice | Twilio |
| Email | Resend |
| Payments | Razorpay |
| Image Storage | ImageKit |

---

## 📂 Repository Structure

```text
HumanSafety/
│
├── HumanSafety-Next/
│   ├── src/
│   │   ├── app/
│   │   │   └── api/v1/
│   │   ├── components/
│   │   ├── lib/
│   │   └── ...
│   ├── docs/
│   ├── public/
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
├── HumanSafety-Mobile/
│   ├── src/
│   │   ├── app/
│   │   ├── api/
│   │   ├── features/
│   │   ├── components/
│   │   ├── safety/
│   │   ├── localization/
│   │   └── theme/
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
├── docs/
│   ├── README.md
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   ├── BACKUP_AND_RECOVERY.md
│   ├── SECURITY.md
│   ├── OPERATIONS.md
│   ├── CONTRIBUTING.md
│   ├── STATUS.md
│   └── ...
│
├── .github/
│   └── workflows/
│
└── README.md
```

---

## 🚀 Quick Start

### 1. Backend & Website

Requirements: Node.js, npm, and MongoDB configuration.

```bash
cd HumanSafety-Next

npm ci
cp .env.example .env.local

npm run doctor
npm run create-first-admin
npm run dev
```

Configure MongoDB and required environment variables using `docs/DEPLOYMENT.md`.

### 2. Mobile Application

Requirements: Node.js, Expo tooling, and a configured backend.

```bash
cd HumanSafety-Mobile

npm ci
cp .env.example .env
```

Set your backend origin:

```env
EXPO_PUBLIC_API_BASE_URL=https://your-backend-domain.com
```

Run the Android development build:

```bash
npx expo run:android
```

A native development build is required for certain device-specific features. Expo Go supports core screens only.

---

## 🧪 Testing & Verification

### Backend

Run inside `HumanSafety-Next`:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Mobile

Run inside `HumanSafety-Mobile`:

```bash
npm run verify
```

### API Documentation

```bash
cd HumanSafety-Next
npm run docs:api
```

---

## 📚 Documentation

Explore the complete project documentation.

| Document | Description |
|---|---|
| [📚 Documentation Index](docs/README.md) | All engineering and project documentation |
| [🏗️ Architecture](docs/ARCHITECTURE.md) | System architecture and data flows |
| [🔌 API Reference](docs/API.md) | Backend REST API documentation |
| [🚀 Deployment](docs/DEPLOYMENT.md) | Setup and production deployment |
| [💾 Backup & Recovery](docs/BACKUP_AND_RECOVERY.md) | Database backup and restoration |
| [⚙️ Operations Guide](docs/OPERATIONS.md) | Jobs, monitoring, and incident recovery |
| [🔐 Security Guide](docs/SECURITY.md) | Authentication, privacy, and security |
| [🤝 Contributing](docs/CONTRIBUTING.md) | Contribution guidelines |
| [📊 Project Status](docs/STATUS.md) | Implementation status and release blockers |

---

## 🔐 Security & Privacy

HumanSafety follows privacy-first engineering principles:

- Server-side authentication and authorization.
- Rotating refresh tokens.
- Secure device token storage.
- Explicit consent before protected actions.
- Foreground-only location sharing.
- Idempotency for safety-critical operations.
- Sensitive-data redaction.
- Webhook signature verification.
- Rate limiting and request validation.
- Administrative audit logging.

Never commit `.env` files, API secrets, private keys, or production credentials.

---

## ⚠️ Production Readiness

The following require real-device or production-environment verification:

- Android and iOS native builds.
- Push notification delivery.
- SMS and voice delivery.
- SOS and offline retry behavior.
- Crash and fall detection.
- Location permission and sharing behavior.
- TalkBack and VoiceOver accessibility.
- Hindi translation review.
- Payment provider integration.
- Database backup and restore drills.
- Staging backend integration tests.

Passing automated tests alone does not establish production readiness.

---

## 🤝 Contributing

Contributions are welcome!

Before submitting changes:

1. Read [CONTRIBUTING.md](docs/CONTRIBUTING.md).
2. Review [ARCHITECTURE.md](docs/ARCHITECTURE.md).
3. Check [API.md](docs/API.md) and the mobile API audit.
4. Follow existing coding and security conventions.
5. Run relevant tests and verification commands.
6. Submit a focused pull request.

---

## 📋 Project Principles

1. Backend is the single source of truth.
2. All clients use supported backend APIs.
3. Authorization is always enforced server-side.
4. User consent is required for protected actions.
5. Location and personal data are minimized.
6. Safety-critical operations use idempotency.
7. Security and accessibility are essential.
8. Emergency assistance is never guaranteed.

---

## ❤️ HumanSafety

**One Platform. Multiple Clients. Connected Safety.**

Built around personal safety, family coordination, organizational collaboration, privacy, and responsible technology.

*HumanSafety supports safety communication and coordination. It does not replace official emergency services.*
