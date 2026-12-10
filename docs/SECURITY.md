
# 🔐 HumanSafety Security Guide

This document describes the authentication, authorization, privacy, consent, webhook security, rate limiting, and secret-management practices used across HumanSafety.

> [!IMPORTANT]
> **Safety Boundary:** HumanSafety is NOT an emergency-dispatch service. Security controls protect accounts, user consent, sensitive data, and notification integrity. They do not guarantee emergency rescue or dispatch.

## 1. 🔑 Authentication & Access Control

HumanSafety uses separate authentication and authorization controls for mobile users, organization members, Admin staff, scheduled jobs, and webhooks.

### 📱 Mobile User Authentication

- Access token lifetime: 15 minutes.
- Refresh token lifetime: 30 days.
- Access tokens use `Bearer` authentication.
- Refresh tokens are single-use and rotate on refresh.
- Refresh-token replay revokes the entire device session family.
- Mobile refresh tokens are stored using secure device storage.

### 🏢 Organization Authorization

Organization endpoints:

```text
/api/v1/org/{organizationId}/...
```

Requirements:

- Authenticated user.
- Active `OrganizationMember` record.
- Authorized `admin` or `operator` role.
- Verified organization status.
- Backend-controlled permission checks.

Unknown or unauthorized organizations return `404` to prevent resource enumeration.

### 🖥️ Admin Console Security

- Email and password authentication.
- HTTP-only session cookies.
- Origin validation.
- MFA where required.
- Four role templates: Administrator, Support, Organization Reviewer, Moderator.
- Default-deny permission checks.
- Minimum 5-character reason for destructive actions.

### ⚙️ Jobs & Webhooks

- Scheduled jobs require `Authorization: Bearer $CRON_SECRET`.
- Compare cron secrets in constant time.
- Webhooks require provider signature verification.
- Validate signatures before applying state changes.
- Public endpoints remain rate-limited.

## 2. 🛡️ CSRF, Rate Limiting & Validation

### CSRF / Origin Protection

- Cookie-authenticated mutations must include an allowed `Origin`.
- Origin validation is enforced through `src/proxy.ts`.
- Bearer-token and webhook authentication follow their respective security rules.

### Rate Limiting

- 60-second sliding-window rate limits.
- Upstash Redis as the primary rate-limiting service.
- MongoDB fallback where configured.
- Fail closed in production if rate limiting is unavailable.
- Stricter per-IP and per-account login limits.

### Login Protection

- Identical error responses for unknown accounts and incorrect passwords.
- Constant-time decoy checks.
- Protection against account enumeration.

### Input Validation

- Validate requests using Zod.
- Strictly validate resource identifiers.
- Return `404` for malformed resource IDs where specified.
- Require `Idempotency-Key` for protected mutations.
- Return `409` when an idempotency key is reused with different content.
- Never echo submitted sensitive values in validation errors.

## 3. 🔒 Privacy, Consent & Data Protection

### Explicit Consent

Require recorded consent before:

- Location sharing.
- Family alerts and journeys.
- Crash/fall automatic SOS.
- Organization assistance requests.
- Peer-support matching.
- Medical-detail sharing.

Organization data scopes include:

- `identity`
- `location`
- Consented medical details after case acceptance only.

Withdrawn consent must prevent further unauthorized access.

### 📍 Location Privacy

| Requirement | Standard | VIP |
|---|---:|---:|
| Maximum sharing duration | 24 hours | 72 hours |
| Approximate location precision | ~1 km | ~1 km |

Additional protections:

- Only authorized recipients can access shared locations.
- Expired or stopped shares cannot be accessed.
- Withdrawn consent blocks further access.
- Recipient reads are recorded in an owner-readable access log.
- Active SOS updates store only the latest position.
- No continuous location tracking history.

### Sensitive Data Redaction

APIs must never expose:

- Password hashes.
- Token hashes.
- Encrypted phone numbers.
- Push notification tokens.

Admin Console must not expose:

- User location coordinates.
- Continuous location history.
- Free-text emergency notes.

Organization views must follow approved data scopes and must not expose unauthorized medical details or coordinates.

## 4. 🔗 Webhook Security & Integrity

All provider webhooks must be authenticated, verified, and protected against replay attacks.

### 💳 Razorpay

- Verify `HMAC-SHA256` using `RAZORPAY_WEBHOOK_SECRET`.
- Read the exact raw request body before parsing.
- Validate `x-razorpay-signature`.
- Compare signatures in constant time.
- Deduplicate events using `x-razorpay-event-id` or payload hash.
- Prevent duplicate payment and entitlement updates.

### 📞 Twilio

- Validate `x-twilio-signature`.
- Verify signatures against the full request URL and sorted form parameters.
- Reject invalid signatures before processing events.

### 📧 Resend / Svix

Validate:

- `svix-id`
- `svix-timestamp`
- `svix-signature`

Use the provider-defined signing format and reject stale timestamps.

### ⚙️ Background Job Protection

- Use `JobLock` for single-flight execution.
- Prevent overlapping job processing.
- Skip duplicate concurrent executions safely.
- Record execution status and errors.

Expected overlap response:

```json
{
  "skipped": "already-running"
}
```

## 5. 🔑 Secrets & Key Management

The following secrets must be unique, high-entropy values of at least 32 characters.

```env
SESSION_SECRET=
MFA_ENCRYPTION_KEY=
OTP_HASH_SECRET=
CRON_SECRET=
MONGODB_URI=
RAZORPAY_WEBHOOK_SECRET=
```

### Secret Management Rules

- Keep secrets in server-side environment variables.
- Never commit credentials to Git.
- Never expose private keys in mobile or public bundles.
- Use a secure password manager.
- Maintain a protected recovery procedure.
- Keep `DEV_FIXED_OTP` unset in production.
- Rotate compromised credentials immediately.

### Key Rotation Impact

| Secret | Rotation Impact |
|---|---|
| `SESSION_SECRET` | Invalidates active sessions |
| `MFA_ENCRYPTION_KEY` | Existing encrypted MFA secrets become unreadable |
| Database credentials | Requires updating `MONGODB_URI` and redeployment |
| `OTP_HASH_SECRET` | Requires reviewing OTP verification compatibility |
| `CRON_SECRET` | Requires updating scheduled job credentials |

**Important:** If `MFA_ENCRYPTION_KEY` is compromised, treat stored MFA secrets as exposed and require affected users and administrators to re-enroll MFA.

## 6. 💾 Backup & Recovery Security

- Maintain MongoDB Atlas backups.
- Store encrypted database backups off-host.
- Keep backups outside public repositories and deployment artifacts.
- Store secret backups securely.
- Maintain a protected recovery note.
- Perform periodic restore drills.
- Verify backup integrity before restoration.
- Restrict backup access to authorized personnel.

## 7. ✅ Security Checklist

- [ ] Mobile token rotation verified.
- [ ] Refresh-token replay protection tested.
- [ ] Organization membership authorization verified.
- [ ] Admin permissions and MFA reviewed.
- [ ] CSRF and Origin protection enabled.
- [ ] Rate limiting operational.
- [ ] Zod validation implemented.
- [ ] Idempotency checks tested.
- [ ] Sensitive API fields redacted.
- [ ] Consent enforcement verified.
- [ ] Webhook signatures validated.
- [ ] Replay protection enabled.
- [ ] Production secrets secured.
- [ ] Database backups protected.
- [ ] Restore procedures tested.

---

**HumanSafety Security** | Authentication • Privacy • Integrity • Protection

*Security protects the platform and its users. HumanSafety does not replace official emergency services or guarantee emergency rescue or dispatch.*
