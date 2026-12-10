
# 🛡️ HumanSafety – Product & Technical Requirements

**HumanSafety** is a personal safety and emergency coordination platform consisting of a Next.js backend, Web/Admin platform, and Expo-based Android and iOS mobile application.

> [!IMPORTANT]
> **Core Safety Requirement:** HumanSafety is NOT an emergency-dispatch service. It does not guarantee emergency rescue, dispatch, or immediate response. All applications, APIs, workflows, and directory listings must clearly communicate this limitation.

---

## 📌 1. Platform Overview

HumanSafety consists of three primary components:

### 🌐 Backend & Web – HumanSafety-Next

- Next.js 16
- TypeScript
- MongoDB with Mongoose
- Upstash Redis
- REST API (`/api/v1`)
- Public website
- Role-based Admin Console

### 📱 Mobile Application – HumanSafety-Mobile

Built using Expo, React Native, and TypeScript.

**User / Family Workspace:**
- Personal safety and SOS
- Safety check-ins
- Family management
- Trusted contacts
- Foreground location sharing
- Peer support
- Organization assistance requests
- VIP subscriptions
- Privacy controls
- AI safety guidance

**Organization Staff Workspace:**
- Emergency request queues
- Organization availability and capacity
- Case management
- Status and location updates
- Verified organization operations

### 🖥️ Admin Console

Four administrative role templates:

1. Administrator
2. Support
3. Organization Reviewer
4. Moderator

Core capabilities:
- Permission-based access
- Shared resource management
- Atomic state transitions
- CSV exports
- Audit logging

### 🌍 Public Website

- Informational and legal pages
- Pricing and contact forms
- Organization applications
- Application status lookup
- Short-lived emergency sharing pages
- Public emergency directory
- OpenStreetMap / Nominatim integration

---

## 🚨 2. Functional Requirements

### 2.1 SOS & Emergency Management

- Create, list, inspect, cancel, and resolve emergencies.
- Support current emergency inspection.
- Track recipient delivery and response states.
- Resend consented email alerts.
- Support periodic live position updates while an emergency is active.
- Store only the latest location point, not a continuous location track.
- Receive incoming emergency alerts.
- Provide non-sending emergency test mode.

### 2.2 Idempotency & Offline Outbox

- Require `Idempotency-Key` for emergency creation, device events, and organization requests.
- Prevent duplicate operations during retries.
- Return `409` when the same key is reused with a different payload.
- Queue offline SOS actions locally.
- Retry queued operations when connectivity returns.
- Preserve the original idempotency key for uncertain retries.

### 2.3 Crash & Fall Detection

- Require explicit `auto-sos` consent.
- Support user confirmation and dismissal.
- Support countdown-based automated confirmation when armed and unanswered.
- Provide clear cancellation and status feedback.

### 2.4 Safety Check-Ins

- Create and edit check-ins before escalation.
- Complete check-ins using an "I'm safe" action.
- Cancel and snooze check-ins.
- Enforce strict snooze limits.
- Schedule reminders and escalations through backend jobs.

---

## 👥 3. Trusted Contacts & Family Safety

### 3.1 Trusted Contacts

- Invitation and acceptance lifecycle.
- Contact activation and decline.
- Leave and removal functionality.
- Explicit sharing consent.
- Optional per-recipient automated voice-call consent.

### 3.2 Family Network

- Create and rename family groups.
- Leave family groups.
- Transfer ownership.
- Manage member roles.
- Support invitations and single-use invite links.
- Configure alert preferences.
- Manage safe places.
- View authorized family locations.
- Support foreground-only journey and location sharing.
- Require explicit recipient selection and consent.

### 3.3 Peer Support

- Restrict matching to adults aged 18+.
- Require age self-attestation and consent.
- Match using coarse location and distance bands.
- Support connection requests.
- Accept, decline, and close connections.
- Allow blocking and moderator reporting.
- Reveal phone numbers only after mutual consent and an accepted, unblocked connection.

---

## 🏢 4. Organization Workflows

### 4.1 Organization Onboarding

- Submit organization applications.
- Upload supporting documents.
- Track application status.
- Review applications through Admin Console.
- Allow only verified organizations to receive user requests.
- Link active `OrganizationMember` accounts with `admin` or `operator` roles.

### 4.2 Organization Requests & Case Management

Users can request help from nearby verified organizations.

Supported data scopes:

- `identity`
- `location`
- Consented medical details after case acceptance only.

Organization operators can manage these transitions:

```text
acknowledge
accept
decline
start
complete
release
```

Additional capabilities:

- Post case updates.
- Provide estimated arrival times.
- Update organization availability.
- Update capacity information.
- Manage beds, ICU, emergency bays, and officers on duty.
- Share ambulance status and location only while working on an accepted case.

### 4.3 Public Emergency Directory

- Display admin-verified organizations.
- Filter by nearby location and organization type.
- Provide call links.
- Display OpenStreetMap with proper attribution.
- Allow users to report incorrect listings.
- Rate-limit listing reports.
- Route reports to Admin review.

---

## 💳 5. Billing, Notifications & AI

### 5.1 Billing & VIP Entitlements

- Keep essential safety features available to everyone.
- Provide additional VIP plan entitlements.
- Support longer location-sharing windows.
- Support custom SOS messages where permitted.
- Integrate Razorpay orders and subscriptions.
- Support refund workflows.
- Reconcile payment webhooks and background jobs.

**Note:** Store receipt verification is not included in the current billing flow.

### 5.2 Notifications

- Notification preferences.
- Notification inbox.
- Read/unread tracking.
- Emergency notifications.
- Trusted-contact notifications.

### 5.3 Support & Incident Reporting

- Create support tickets.
- Reply to support requests.
- Submit incident reports.
- Support report attachments.
- Provide moderator follow-up.

### 5.4 AI Safety Assistant

- Provide informational safety guidance.
- Display explicit non-emergency notices.
- Display explicit non-medical notices.
- Never represent AI guidance as emergency dispatch or guaranteed assistance.

---

## 🔒 6. Privacy & Consent Requirements

### 6.1 Consent Before Action

Explicit recorded consent is required for:

- Location sharing.
- Family alerts and journeys.
- Crash/fall automatic SOS.
- Automated voice alerts.
- Organization automatic sharing.
- Medical-detail sharing.

Missing or withdrawn consent must fail closed:

```http
403 CONSENT_REQUIRED
```

### 6.2 Location Privacy

- Standard location-sharing duration: Maximum 24 hours.
- VIP location-sharing duration: Maximum 72 hours.
- Approximate location shares rounded to approximately 1 km.
- Block reads for paused, stopped, or expired shares.
- Block reads when consent is withdrawn.
- Record recipient access in an owner-readable access log.

### 6.3 Admin & API Data Redaction

Never expose:

- Password hashes.
- Token hashes.
- Encrypted phone numbers.
- Push tokens.

Admin Console must not expose:

- User coordinates.
- Continuous location history.
- Free-text emergency notes.

Organization request views must expose authorized data scopes and states rather than unrestricted user coordinates or medical details.

### 6.4 Privacy Rights

- Consent history inspection.
- Personal data export requests.
- Staff-reviewed deletion requests.
- Retention and legal compliance checks.

---

## 🛡️ 7. Security Requirements

### 7.1 Authentication & Sessions

- User access tokens expire after 15 minutes.
- Refresh tokens are single-use and rotate.
- Refresh token lifetime: 30 days.
- Refresh-token replay revokes the device session family.
- Require HTTP-only session cookies for cookie-authenticated web sessions.
- Enforce origin checks.
- Require MFA where applicable for Admin staff.
- Enforce active verified organization membership.
- Return `404` for unknown or unauthorized organization resources.

### 7.2 CSRF & Rate Limiting

- Validate allowed `Origin` on cookie-authenticated mutations.
- Implement origin checks through `src/proxy.ts`.
- Use Upstash Redis sliding-window rate limiting.
- Rate-limit window: 60 seconds.
- Fail closed in production when Redis is unavailable.
- Validate incoming data using Zod.
- Use consistent API error envelopes.
- Never expose internal errors or echo submitted sensitive values.

### 7.3 Webhook Security

Verify provider signatures and implement replay protection and deduplication.

Supported integrations:

- Razorpay HMAC.
- Twilio SMS signatures.
- Twilio voice signatures.
- Resend / Svix headers.

Webhook verification must use the appropriate raw request body or provider-signed headers.

---

## ⚙️ 8. Background Jobs & Operations

Scheduled jobs must use:

- `JobLock`
- `CRON_SECRET`
- Duplicate-execution protection.

### Safety-Critical Jobs

```text
process-notification-outbox
process-device-events
check-in-scheduler
process-emergency-escalations
```

### Additional Jobs

- Payment reconciliation.
- Token cleanup.
- Session cleanup.
- Expired-data purging.

Time-sensitive safety jobs must execute at appropriately frequent intervals.

---

## 💾 9. Backups & Infrastructure

### Database Backups

- MongoDB Atlas continuous backups.
- Encrypted `mongodump` backups.
- Store backups off-host.
- Perform restore drills in a separate database.
- Repeat restore testing after major infrastructure changes.

### Secret Management

Maintain separate high-entropy secrets:

```env
SESSION_SECRET=
MFA_ENCRYPTION_KEY=
OTP_HASH_SECRET=
CRON_SECRET=
```

Production requirements:

- Never use `DEV_FIXED_OTP`.
- Never commit secrets to Git.
- Keep provider credentials server-side.
- Rotate exposed credentials immediately.

### Monitoring

Monitor:

```text
/api/v1/health/ready
ERROR_WEBHOOK_URL
```

Track API availability, background job failures, webhook failures, and safety-critical request processing.

---

## 🧪 10. Testing & Quality Assurance

Before production deployment, complete:

- TypeScript typecheck.
- ESLint validation.
- Unit tests.
- API contract tests.
- Integration tests.
- Backend and mobile builds.
- Authentication and authorization testing.
- Idempotency and retry testing.
- Privacy and consent testing.
- Webhook signature testing.
- Background job testing.
- Real-device safety testing.

### Mobile Device Testing

- Android and iOS SOS workflows.
- Push notification delivery.
- Location sharing.
- Crash and fall detection.
- Volume-button and shake triggers.
- Accessibility testing.
- Network interruption and offline recovery.

### Web & Admin Testing

- Role-based permissions.
- MFA workflows.
- Organization verification.
- Admin audit logging.
- CSV export permissions.
- Atomic state transitions.
- Data redaction.
- CSRF and rate limiting.

---

## 🚀 11. Production Launch Requirements

Production rollout is permitted only after:

- [ ] Backend and mobile integration verified.
- [ ] API contracts validated.
- [ ] Authentication and session security tested.
- [ ] Organization authorization verified.
- [ ] SOS retry and idempotency tested.
- [ ] Consent enforcement verified.
- [ ] Privacy redaction validated.
- [ ] Webhook signatures verified.
- [ ] Background jobs tested.
- [ ] Database backup and restore drill completed.
- [ ] Monitoring configured.
- [ ] Android and iOS builds tested.
- [ ] Admin permissions reviewed.
- [ ] Real-device testing completed.
- [ ] Emergency-dispatch limitations clearly communicated.

---

## 📋 12. Core Engineering Principles

1. Backend is the single source of truth.
2. Never trust frontend-only authorization.
3. Never expose sensitive data unnecessarily.
4. Never perform consent-dependent actions without consent.
5. Never represent an SOS request as confirmed without backend confirmation.
6. Never create duplicate safety-critical operations.
7. Never expose private credentials in client applications.
8. Never imply guaranteed emergency rescue or dispatch.
9. Apply data minimization across APIs, Admin, Web, and Mobile.
10. Prioritize reliability, privacy, accessibility, and user safety.

---

## 🎯 13. Final Product Objective

Build a secure, privacy-conscious, accessible, and reliable personal safety platform connecting individuals, families, trusted contacts, verified organizations, and authorized administrative teams.

**HumanSafety – Personal Safety, Family Protection & Emergency Coordination.**

> **Important:** HumanSafety facilitates safety communication and coordination. It does not replace official emergency services, medical professionals, police, ambulance dispatch, or guaranteed emergency response.
