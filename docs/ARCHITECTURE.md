
# 🏗️ HumanSafety Architecture

HumanSafety is a multi-client safety and coordination platform powered by a centralized Next.js API (`/api/v1`), MongoDB, and Upstash Redis.

> [!IMPORTANT]
> HumanSafety is NOT an emergency-dispatch service. Organization requests create coordination cases only. Notification delivery does not guarantee emergency rescue or immediate response.

## 1. 🌐 System Overview

```text
+----------------------+----------------------+----------------------+
|   Mobile App         |   Public Website     |   Admin Console      |
|   Expo / React Native|   Next.js            |   Next.js            |
|----------------------|----------------------|----------------------|
| - User / Family      | - Public Pages       | - Administrator      |
| - Organization Staff | - Emergency Directory| - Support            |
| - Emergency SOS      | - Pricing            | - Organization Review|
| - Location Sharing   | - Organization Forms | - Moderator          |
+----------+-----------+----------+-----------+----------+-----------+
           |                      |                      |
           +----------------------+----------------------+
                                  |
                             HTTPS / JSON
                              /api/v1
                                  |
                                  v
+------------------------------------------------------------------+
|                    HumanSafety-Next Backend                      |
|                                                                  |
|  Authentication & Authorization | API Validation               |
|  SOS & Emergency Management     | Organization Management       |
|  Family & Trusted Contacts      | Billing & Notifications       |
|  Admin Permissions              | Audit Logging                 |
|  Background Jobs                | Provider Webhooks             |
+----------------------+-------------------+-----------------------+
                       |                   |
              +--------+--------+   +------+---------+
              |                 |   |                |
              v                 v   v                v
       +-------------+   +-------------+   +----------------------+
       | MongoDB     |   | Upstash     |   | External Providers   |
       | Atlas       |   | Redis       |   |                      |
       |             |   |             |   | Twilio               |
       | Users       |   | Rate Limits |   | Resend               |
       | Organizations|  | Temporary   |   | Firebase FCM         |
       | Emergencies |   | State       |   | Razorpay             |
       | Family      |   |             |   | ImageKit             |
       | Billing     |   |             |   | OpenStreetMap        |
       | Audit Logs  |   |             |   | Nominatim            |
       +-------------+   +-------------+   +----------------------+
```

## 2. 🧩 Core Components

| Component | Technology | Responsibility |
|---|---|---|
| Mobile App | Expo / React Native | User and organization experiences |
| Public Website | Next.js | Public pages and directory |
| Admin Console | Next.js | Platform administration |
| Backend API | Next.js 16 | Business logic and authorization |
| Database | MongoDB / Mongoose | Persistent application data |
| Cache | Upstash Redis | Rate limiting and temporary state |

## 3. 🔐 Authentication Flow

```text
User Login
    |
    v
Backend Authentication
    |
    v
Issue Access & Refresh Tokens
    |
    v
Load Organization Memberships
    |
    v
Server-Side Authorization
    |
    +-------------------+
    |                   |
    v                   v
User / Family      Organization Staff
Workspace          Membership Verification
                        |
                   Active / Blocked
```

- Access tokens expire after 15 minutes.
- Refresh tokens rotate and expire after 30 days.
- Refresh-token replay revokes the device session family.
- Staff sessions use HTTP-only cookies where applicable.
- Admin MFA is enforced where required.
- Organization access requires verified membership.

## 4. 🗄️ Database & Cache

**MongoDB Atlas**
- Users and profiles
- Organizations and memberships
- Emergencies and SOS records
- Trusted contacts and family groups
- Location shares and check-ins
- Organization requests
- Billing and notifications
- Support and audit logs

**Upstash Redis**
- 60-second sliding-window rate limits
- Temporary operational state
- Distributed request coordination where implemented

## 5. 🚨 SOS & Emergency Workflow

```text
User Initiates SOS
        |
        v
Consent Validation
        |
        v
Idempotency Key
        |
        v
Backend API
        |
        v
Create Emergency
        |
        v
Notification Processing
        |
        v
Delivery Status Update
        |
        v
Client Displays Status
```

- Offline SOS actions use a local outbox.
- Retries reuse the original idempotency key.
- Duplicate requests are prevented.
- Unknown outcomes display `Not Confirmed`.
- Emergency test mode does not send real alerts.

## 6. 🏢 Organization Workflow

```text
User Requests Assistance
          |
          v
Find Verified Organizations
          |
          v
Create Organization Case
          |
          v
Operator Reviews Request
          |
          v
Accept / Decline
          |
          v
Start / Update / Complete
          |
          v
Release Case
```

Organization operators manage authorized cases, availability, capacity, and status updates.

Medical details require explicit consent and case acceptance.

## 7. 📍 Location & Privacy

- Foreground-only location sharing.
- No background location tracking.
- Standard sharing limit: 24 hours.
- VIP sharing limit: 72 hours.
- Approximate location: approximately 1 km precision.
- Stop access when sharing expires or consent is withdrawn.
- Maintain owner-readable recipient access logs.

## 8. 🔌 External Integrations

| Provider | Purpose |
|---|---|
| Twilio | SMS and voice |
| Resend | Email notifications |
| Firebase FCM | Push notifications |
| Razorpay | Payments |
| ImageKit | Profile images |
| OpenStreetMap | Map display |
| Nominatim | Location lookup |

Provider credentials remain server-side. Webhooks require signature verification and replay protection.

## 9. ⚙️ Background Jobs

```text
process-notification-outbox
process-device-events
check-in-scheduler
process-emergency-escalations
```

Additional jobs handle payment reconciliation, token cleanup, session cleanup, and expired-data purging.

Jobs use `JobLock` and `CRON_SECRET`.

## 10. 🛡️ Security Architecture

- JWT authentication and rotating refresh tokens.
- HTTP-only staff session cookies.
- CSRF and Origin validation.
- Zod request validation.
- Redis rate limiting.
- Idempotency protection.
- Webhook signature verification.
- Sensitive-data redaction.
- Permission-based Admin access.
- Audit logging.
- Server-side secret management.

## 11. 💾 Backup & Monitoring

- MongoDB Atlas continuous backups.
- Encrypted off-host database backups.
- Separate-database restore testing.
- Backend health monitoring.
- Background job monitoring.
- Webhook and notification failure monitoring.

Health endpoint:

```text
/api/v1/health/ready
```

## 12. 🚀 Deployment

```text
Git Repository
      |
      v
CI Verification
      |
      +------------------+
      |                  |
      v                  v
 Next.js Build       Expo Build
      |                  |
      v                  v
 Web / API          Android / iOS
      |                  |
      +--------+---------+
               |
               v
       Production Backend
               |
         +-----+-----+
         |           |
         v           v
      MongoDB     Upstash Redis
         |
         v
       Backups
```

## 13. 🎯 Architecture Principles

1. Backend is the single source of truth.
2. All clients use supported `/api/v1` endpoints.
3. Authorization is enforced server-side.
4. Safety-critical requests use idempotency.
5. Protected actions require explicit consent.
6. Sensitive data follows privacy-first principles.
7. Location sharing remains foreground-only.
8. Administrative operations are audited.
9. Notification delivery never guarantees rescue.
10. Reliability and user safety are priorities.

---

**HumanSafety — One Platform. Multiple Clients. Centralized Security. Privacy-First Safety Coordination.**

*HumanSafety does not replace official emergency services or guarantee emergency dispatch or rescue.*
