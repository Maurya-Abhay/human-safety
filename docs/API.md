# HumanSafety API

Generated from the route handlers by `npm run docs:api`. A test fails when a route exists that is not listed here, so this file cannot silently drift. Every statement about validation, errors, rate limits and side effects below is read from the source of that route.

## 1. Version, base URL and environment

- **Version:** `v1`. All endpoints live under `/api/v1`.
- **Base URL:** the deployment's `NEXT_PUBLIC_APP_URL` (HTTPS in production), for example `https://app.example.com/api/v1`.
- **Runtime:** Next.js App Router Route Handlers on Vercel (Node.js). Scheduled jobs are invoked by Vercel Cron with `GET`.
- **Data:** MongoDB. Run `npm run migrate` on each deployment to create and reconcile indexes (production connections do not auto-build them).
- **Providers** (SMS, email, push, payments, AI, rate limiting) are configured by environment variables; an unconfigured provider answers `503` or is disabled. It never fakes success. Status is visible in Admin > Integrations.

## 2. Authentication and authorization

| Scheme | Used by | How it works |
|---|---|---|
| **User access token** | Mobile client (user / family and organization operators) | `Authorization: Bearer <accessToken>`. Token lives 15 minutes. `POST /auth/login` or `/auth/register` returns it with a single-use `refreshToken` (30 days). `POST /auth/token/refresh` rotates both. Replaying a used refresh token revokes that device's whole session family. |
| **Organization member** | Hospital, ambulance, police / help-desk clients | A user token plus an active `OrganizationMember` link to a **verified** organization, created by Admin staff. Roles: `admin`, `operator`. Unknown and foreign organizations both return `404`. |
| **Staff session** | Admin Console | HTTP-only cookie after email + password and MFA where required. All mutations must come from the app's own origin. |
| **Cron secret** | `/jobs/*` | `Authorization: Bearer $CRON_SECRET`, compared in constant time. |
| **Provider signature** | `/webhooks/*` | Verified on the exact raw bytes; see section 7. |
| **Public** | Public website endpoints | No credentials. Rate limited and Origin checked. |

**Admin roles** (exactly four) and their permissions. A staff member may also hold extra permissions granted individually.

| Role | Permissions |
|---|---|
| Administrator | all 34 permissions |
| Support | `dashboard.read`, `users.read`, `support.read`, `support.write`, `contact-messages.read`, `contact-messages.write` |
| Organization Reviewer | `dashboard.read`, `organizations.read`, `organizations.review`, `organization-requests.read` |
| Moderator | `dashboard.read`, `incidents.read`, `incidents.moderate` |

Default is deny: an action that needs a permission the role lacks returns `403 FORBIDDEN`.

Admin list filters also expose a small number of documented, validated queue presets: `organization-requests?state=open` includes submitted/queued/delivered/acknowledged/accepted/in-progress; `incidents?status=open` includes non-terminal review states; `support-tickets?status=open` includes open and assigned tickets. Support can additionally use `unassigned=true`. These presets are translated to explicit server-side `$in` / null filters; arbitrary values are rejected.

## 3. Portal and client index

| Portal / client | Endpoints | Notes |
|---|---|---|
| HumanSafety Mobile App: User / Family | 162 | Account, devices, privacy, family, trusted contacts, emergencies, check-ins, location, support, billing, AI. |
| HumanSafety Mobile App: Organization Staff | 14 | Profile, availability, case queue and actions, operator status. |
| Public Website | 21 | Content, forms, pricing, health. |
| Admin Console | 36 | One resource engine plus settings, staff and auth. |
| Internal webhooks and scheduled jobs | 18 | Cron and provider callbacks. |

**Organization clients by type** (all use `/org/{organizationId}/…`; the type is the organization's operational type):

- **Hospital:** `PUT /org/{organizationId}/availability`, `GET /org/{organizationId}/cases`, `GET /org/{organizationId}/cases/{caseId}`, `POST /org/{organizationId}/cases/{caseId}/actions/{action}`, `POST /org/{organizationId}/cases/{caseId}/updates`, `POST /org/{organizationId}/me/location`, `PUT /org/{organizationId}/me/status`, `GET /org/{organizationId}/members`, `GET /org/{organizationId}/profile`, `PATCH /org/{organizationId}/profile`, `GET /org/applications`, `POST /org/applications`, `POST /org/applications/{applicationId}/link`, `GET /org/memberships`. Capacity (beds, ICU, emergency bays) is set through `PUT …/availability`.
- **Ambulance:** `PUT /org/{organizationId}/availability`, `GET /org/{organizationId}/cases`, `GET /org/{organizationId}/cases/{caseId}`, `POST /org/{organizationId}/cases/{caseId}/actions/{action}`, `POST /org/{organizationId}/cases/{caseId}/updates`, `POST /org/{organizationId}/me/location`, `PUT /org/{organizationId}/me/status`, `GET /org/{organizationId}/members`, `GET /org/{organizationId}/profile`, `PATCH /org/{organizationId}/profile`, `GET /org/applications`, `POST /org/applications`, `POST /org/applications/{applicationId}/link`, `GET /org/memberships`. Adds operator status and live position (`me/status`, `me/location`). Position is shown to a requester only while that operator works the requester's accepted case.
- **Police / Help Desk:** `PUT /org/{organizationId}/availability`, `GET /org/{organizationId}/cases`, `GET /org/{organizationId}/cases/{caseId}`, `POST /org/{organizationId}/cases/{caseId}/actions/{action}`, `POST /org/{organizationId}/cases/{caseId}/updates`, `POST /org/{organizationId}/me/location`, `PUT /org/{organizationId}/me/status`, `GET /org/{organizationId}/members`, `GET /org/{organizationId}/profile`, `PATCH /org/{organizationId}/profile`, `GET /org/applications`, `POST /org/applications`, `POST /org/applications/{applicationId}/link`, `GET /org/memberships`. Police / help-desk alerts arrive as cases in the same queue; `officersOnDuty` is set through `PUT …/availability`.

User-side endpoints used to reach organizations: `GET /organizations/nearby`, `GET /organizations/{organizationId}`, `POST|GET /organization-requests`, `GET /organization-requests/{requestId}`, `POST /organization-requests/{requestId}/cancel`. `GET /org/memberships` tells a client which organizations (and which type) the signed-in person operates for.

## 4. Conventions

- **Envelope.** Success: `{ "success": true, "data": …, "meta": { "requestId", "timestamp" } }`. Failure: `{ "success": false, "error": { "code", "message", "details": [] }, "meta": … }`. `details` lists `{ path, message }` for validation errors; it never echoes submitted values.
- **Status codes.** `400` malformed request or missing idempotency key, `401` not authenticated, `403` not allowed (also consent missing or Origin not allowed), `404` not found (also returned when you lack access, so existence is not revealed), `409` wrong state or conflict, `410` expired, `422` validation failed, `429` rate limited, `500` unexpected (no internals leaked), `502/503` provider problem or not configured.
- **Pagination.** User and organization lists use keyset pagination (`limit` 1-100, default 25; `cursor` from `nextCursor`, newest first). Admin lists use `page` (max 200) and `pageSize` (10, 25, 50, 100) with a total.
- **Idempotency.** Emergency creation, device events and organization requests require an `Idempotency-Key` header (8-128 characters of `A-Za-z0-9._:-`). A repeated key returns the original result; reusing it for different content is `409`.
- **Identifiers** are 24-character hex strings. A malformed identifier is `404`, never `500`.
- **Empty body.** An endpoint whose body fields are all optional accepts an empty body.
- **Time** is ISO 8601 UTC.

## 5. Rate limits and security-sensitive constraints

- **Rate limits** use a 60-second sliding window in Redis (Upstash). In production, if the limiter is unavailable the request is **refused** (fail closed). Per-endpoint limits are listed below; user writes default to 120/min and staff writes to 60/min.
- **Sign-in:** 20/min per IP and 6/min per phone for users; 5/min per IP and 8/min per email for staff, with identical errors for unknown and wrong credentials and a constant-time decoy check.
- **CSRF:** every mutation carrying browser cookies must have the app's own `Origin` (enforced globally in `src/proxy.ts`). Bearer-token and webhook callers are unaffected.
- **Location:** shares are limited to 24 hours in total, recipients must be active trusted contacts who consented, "approximate" shares are rounded to roughly 1 km, and each recipient read is written to an access log the owner can read.
- **Medical details and personal data** are shared with an organization only after it accepts a case, only within the scope the requester chose, and only with recorded consent; each read of medical details is audited.
- **Secrets** (password hashes, token hashes, encrypted phone numbers and push tokens) are never returned by any endpoint. A test scans every route for this.
- **Safety wording:** HumanSafety does not dispatch emergency services. A request to an organization is a platform request the organization may decline or never see; "queued" or "sent" never means "delivered" or "seen".

## 6. Endpoints

### HumanSafety Mobile App: User / Family

#### `GET /api/v1/ai/conversations`

List conversations.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `409 TOO_MANY_CONVERSATIONS`, `422 INVALID_CURSOR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(AiConversation, { ownerId: ctx.userId, state: "active" }, request, "title state createdAt", (x: any) => ({ id: String(x._id), title: x.title ?? null, state: x.state, createdAt: isoOrNull(x.createdAt) })), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/ai/conversations/route.ts`

#### `POST /api/v1/ai/conversations`

Create conversation.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 10 requests/min per user (ai-conversation-create)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 TOO_MANY_CONVERSATIONS`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ title: z.string().trim().max(200).optional() })); if ((await AiConversation.countDocuments({ ownerId: ctx.userId, state: "active" })) >= 50) throw new HttpError(409, "TOO_MANY_CONVERSATIONS", "Delete an old conversation before starting a new one."); const item = await AiConversation.create({ ownerId: ctx.userId, title, state: "active", provider: env.AI_PROVIDER, retentionUntil: new Date(Date.now() + 30 * 86_400_000) }); await AiMessage.create({ conversationId: item._id, role: "system", redactedContent: "Safety assistant guidance only; not emergency dispatch or medical diagnosis.", safetyCode: "standard" }); return success({ id: String(item._id), state: "active" }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(item._id), state: "active" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/ai/conversations/route.ts`

#### `GET /api/v1/ai/conversations/{conversationId}`

Get one conversation.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `conversationId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { id: String(conversation._id), title: conversation.title ?? null, messages: messages.map((m) => ({ id: String(m._id), role: m.role, content: m.redactedContent, safetyCode: m.safetyCode })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/ai/conversations/[conversationId]/route.ts`

#### `DELETE /api/v1/ai/conversations/{conversationId}`

Deletes the conversation and every message in it.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `conversationId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/ai/conversations/[conversationId]/route.ts`

#### `POST /api/v1/ai/conversations/{conversationId}/messages`

Create message.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `conversationId`
- **Rate limit:** 10 requests/min (ai-message)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 AI_EMPTY_RESPONSE`, `503 AI_PROVIDER_ERROR`, `503 AI_PROVIDER_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  z.object({ message: z.string().trim().min(1).max(5000) })
  ```
- **Success `data`:**

  ```ts
  { reply: URGENT_SAFETY_RESPONSE, safetyNotice: "Informational guidance only. HumanSafety is not emergency dispatch, medical diagnosis or professional advice.", });
  ```
- **Source:** `src/app/api/v1/ai/conversations/[conversationId]/messages/route.ts`

#### `GET /api/v1/ai/status`

Whether the assistant can answer. The provider and model names are not exposed.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Source:** `src/app/api/v1/ai/status/route.ts`

#### `POST /api/v1/auth/login`

Sign in with phone, password and device. Returns a 15-minute access token and a single-use refresh token.

- **Client:** Mobile client: user / family
- **Auth:** Public
- **Side effects:** Issues a new access token and rotating refresh token.
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`
- **Request body (Zod):**

  ```ts
  schema); const user = await authenticateUser(request, body); const device = await registerDevice(String(user._id), body.device); const tokens = await issueTokens(String(user._id), String(device._id)); return success({ user: { id: String(user._id), displayName: user.displayName, phone: user.phone }, deviceId: String(device._id), ...tokens });
  ```
- **Success `data`:**

  ```ts
  { user: { id: String(user._id), displayName: user.displayName, phone: user.phone }, deviceId: String(device._id), ...tokens });
  ```
- **Source:** `src/app/api/v1/auth/login/route.ts`

#### `POST /api/v1/auth/logout-all`

Sign out every device: access sessions, refresh tokens and push tokens are revoked.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Revokes sessions, refresh tokens and push tokens.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { sessionsRevoked: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/auth/logout-all/route.ts`

#### `POST /api/v1/auth/mfa/disable`

Turn off MFA after re-verification.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 3 requests/min (mfa-disable)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 MFA_INVALID`, `401 REAUTHENTICATION_FAILED`, `401 UNAUTHENTICATED`, `403 MFA_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ password: z.string().min(8).max(128), code: z.string().regex(/^\d{6}$/).optional(), reason: z.string().trim().min(5).max(500), })
  ```
- **Success `data`:**

  ```ts
  { enabled: false, required: false });
  ```
- **Source:** `src/app/api/v1/auth/mfa/disable/route.ts`

#### `POST /api/v1/auth/mfa/recovery`

Generate a new set of one-time recovery codes.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `400 RECOVERY_INVALID`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { recoveryAccepted: true, mfaResetRequired: true });
  ```
- **Source:** `src/app/api/v1/auth/mfa/recovery/route.ts`

#### `POST /api/v1/auth/mfa/setup`

Start authenticator-app enrolment and return the setup secret.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `403 PASSWORD_CHANGE_REQUIRED`, `409 MFA_ALREADY_ENABLED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { otpauthUri, qrDataUrl });
  ```
- **Source:** `src/app/api/v1/auth/mfa/setup/route.ts`

#### `POST /api/v1/auth/mfa/verify-setup`

Confirm enrolment with a code from the authenticator app.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 6 requests/min (mfa-setup)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `400 MFA_INVALID`, `400 MFA_NOT_SETUP`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `403 PASSWORD_CHANGE_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { enabled: true, authenticated: Boolean(pending), recoveryCodes });
  ```
- **Source:** `src/app/api/v1/auth/mfa/verify-setup/route.ts`

#### `POST /api/v1/auth/otp/request`

Send a one-time code to a phone number (rate limited).

- **Client:** Mobile client: user / family
- **Auth:** Public
- **Side effects:** Sends email through the configured provider.
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 OTP_DELIVERY_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  z.object({ target: z.string().trim().min(8).max(200), purpose: z.enum(["register", "login", "reset", "email"]), }).superRefine(({ target, purpose }, context) => { const validTarget = purpose === "email" ? z.string().email().safeParse(target).success : /^\+[1-9]\d{7,14}$/.test(target); if (!validTarget) context.addIssue({ code: "custom", message: purpose === "email" ? "A valid email address is required." : "Use an international phone number." }); })
  ```
- **Success `data`:**

  ```ts
  { expiresInSeconds: 600, delivery: "development-console" });
  ```
- **Source:** `src/app/api/v1/auth/otp/request/route.ts`

#### `POST /api/v1/auth/otp/verify`

Verify the code and receive a short-lived proof used by registration or password reset.

- **Client:** Mobile client: user / family
- **Auth:** Public
- **Errors:** `400 OTP_INVALID`, `403 ORIGIN_NOT_ALLOWED`, `409 OTP_ALREADY_USED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ target: z.string().trim().min(8).max(200), purpose: z.enum(["register", "login", "reset", "email"]), otp: z.string().regex(/^\d{6}$/), }).superRefine(({ target, purpose }, context) => { const validTarget = purpose === "email" ? z.string().email().safeParse(target).success : /^\+[1-9]\d{7,14}$/.test(target); if (!validTarget) context.addIssue({ code: "custom", message: purpose === "email" ? "A valid email address is required." : "Use an international phone number." }); })
  ```
- **Success `data`:**

  ```ts
  { proofExpiresInSeconds: 600, proof });
  ```
- **Source:** `src/app/api/v1/auth/otp/verify/route.ts`

#### `POST /api/v1/auth/password/forgot`

Request a password-reset code. Always answers the same way so accounts cannot be probed.

- **Client:** Mobile client: user / family
- **Auth:** Public
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 OTP_DELIVERY_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/) })
  ```
- **Success `data`:**

  ```ts
  { requested: true }); const parsed = schema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return success({ requested: true }); const limited = await enforceRateLimit(rateLimitKey("password-reset", parsed.data.phone), 3); if (!limited.success) return success({ requested: true }); await connectDb(); const fixedOtp = getDevelopmentFixedOtp(); const otp = fixedOtp ?? String(randomInt(100000, 999 …
  ```
- **Source:** `src/app/api/v1/auth/password/forgot/route.ts`

#### `POST /api/v1/auth/password/reset`

Set a new password using a verified proof. Signs the person out everywhere.

- **Client:** Mobile client: user / family
- **Auth:** Public
- **Side effects:** Writes an audit-log entry. Revokes sessions, refresh tokens and push tokens.
- **Errors:** `400 OTP_INVALID`, `403 ORIGIN_NOT_ALLOWED`, `409 OTP_ALREADY_USED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/), otp: z.string().regex(/^\d{6}$/), newPassword: z.string().min(8).max(128), })
  ```
- **Success `data`:**

  ```ts
  { reset: true, message: "If the account is eligible, the password reset has been processed." }); await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(parsed.data.newPassword) } }); await revokeAllDevices(String(user._id)); await AuditLog.create({ actorId: user._id, actorType: "user", action: "user.password.reset", resourceType: "user_account", resourceId: user.id }); return success({ res …
  ```
- **Source:** `src/app/api/v1/auth/password/reset/route.ts`

#### `POST /api/v1/auth/register`

Create an account from a verified OTP proof. Returns tokens for the registering device.

- **Client:** Mobile client: user / family
- **Auth:** Public
- **Side effects:** Issues a new access token and rotating refresh token.
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `403 PROOF_INVALID`, `409 PHONE_IN_USE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."), displayName: z.string().trim().min(2).max(100), password: z.string().min(8).max(128), proof: z.string().min(20).max(200), device: deviceSchema, })
  ```
- **Success `data`:**

  ```ts
  { user: { id: user.id, phone: user.phone, displayName: user.displayName }, deviceId: String(device._id), ...tokens });
  ```
- **Source:** `src/app/api/v1/auth/register/route.ts`

#### `GET /api/v1/auth/session`

The signed-in user and current device.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Success `data`:**

  ```ts
  { id: ctx.userId, displayName: ctx.user.displayName, phone: ctx.user.phone, deviceId: ctx.deviceId }, ctx.requestId); response.headers.set("Cache-Control", "private, no-store"); return response;
  ```
- **Source:** `src/app/api/v1/auth/session/route.ts`

#### `POST /api/v1/auth/session`

Signs out the current device: its access session and refresh tokens end together.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/auth/session/route.ts`

#### `POST /api/v1/auth/token/refresh`

No cookie or Bearer token is involved, so no Origin check applies; the refresh token is the credential.

- **Client:** Mobile client: user / family
- **Auth:** Public
- **Errors:** `401 REFRESH_TOKEN_REUSED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/auth/token/refresh/route.ts`

#### `POST /api/v1/billing/orders`

Create order.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Calls Razorpay.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 PLAN_UNAVAILABLE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 PAYMENT_NOT_CONFIGURED`, `503 SUBSCRIPTION_CHECKOUT_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  z.object({ planId: z.string().min(1).max(100) })
  ```
- **Success `data`:**

  ```ts
  { keyId: env.RAZORPAY_KEY_ID, orderId: providerOrder.id, amount: plan.amountPaise, currency: plan.currency, internalPaymentId: order.id, plan: { id: plan._id, name: plan.name } });
  ```
- **Source:** `src/app/api/v1/billing/orders/route.ts`

#### `POST /api/v1/billing/payments/verify`

Verify (payment).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Calls Razorpay.
- **Errors:** `400 PAYMENT_SIGNATURE_INVALID`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 PAYMENT_ORDER_NOT_FOUND`, `409 ACCOUNT_NOT_ACTIVE`, `409 PAYMENT_ALREADY_RECORDED`, `409 PAYMENT_DETAILS_MISMATCH`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 PAYMENT_NOT_CONFIGURED`
- **Request body (Zod):**

  ```ts
  z.object({ razorpay_order_id: z.string().min(1), razorpay_payment_id: z.string().min(1), razorpay_signature: z.string().min(1) })
  ```
- **Success `data`:**

  ```ts
  { status: "signature-valid", entitlement: "not-activated", providerStatus: providerPayment.status }); const existingPayment = await Payment.findOne({ razorpayPaymentId: parsed.data.razorpay_payment_id }).lean(); if (existingPayment && ( String(existingPayment.orderId) !== String(order._id) || String(existingPayment.userId) !== String(auth.account._id) || existingPayment.status === "refunded" )) { return failure("PAYM …
  ```
- **Source:** `src/app/api/v1/billing/payments/verify/route.ts`

#### `POST /api/v1/billing/refund-requests`

Create refund request.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ paymentId: z.string().regex(/^[a-f\d]{24}$/i).refine((value) => mongoose.isValidObjectId(value)), reason: z.string().trim().min(5).max(500) })
  ```
- **Success `data`:**

  ```ts
  { id: existing._id, state: existing.state, repeated: true }); try { const refund = await Refund.create({ paymentId: payment._id, amountPaise: payment.amountPaise, reason: parsed.data.reason, state: "requested", actorId: auth.account._id }); return success({ id: refund.id, state: "requested" }); } catch (error) { if ((error as { code?: number }).code !== 11000) throw error; const active = await Refund.findOne({ paymen …
  ```
- **Source:** `src/app/api/v1/billing/refund-requests/route.ts`

#### `GET /api/v1/billing/subscriptions`

List subscriptions.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `409 SUBSCRIPTION_EXISTS`, `409 SUBSCRIPTION_NOT_AVAILABLE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 PAYMENT_NOT_CONFIGURED`
- **Success `data`:**

  ```ts
  { items: items.map((item) => ({ id: item._id, status: item.status, currentPeriodStart: item.currentPeriodStart, currentPeriodEnd: item.currentPeriodEnd })) });
  ```
- **Source:** `src/app/api/v1/billing/subscriptions/route.ts`

#### `POST /api/v1/billing/subscriptions`

Create subscription.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 5 requests/min per user (billing-subscriptions)
- **Side effects:** Calls Razorpay.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 SUBSCRIPTION_EXISTS`, `409 SUBSCRIPTION_NOT_AVAILABLE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 PAYMENT_NOT_CONFIGURED`
- **Success `data`:**

  ```ts
  { keyId: env.RAZORPAY_KEY_ID, checkoutUrl: (provider as { short_url?: string }).short_url ?? null, subscriptionId: provider.id, internalSubscriptionId: subscription.id, plan: { id: plan._id, name: plan.name, amountPaise: plan.amountPaise, currency: plan.currency, billingInterval: plan.billingInterval } });
  ```
- **Source:** `src/app/api/v1/billing/subscriptions/route.ts`

#### `GET /api/v1/check-ins`

List check ins.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Query parameters:** `state`
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `404 NOT_FOUND`, `409 TOO_MANY_CHECK_INS`, `422 DUE_IN_THE_PAST`, `422 FAMILY_RECIPIENT_NOT_ALLOWED`, `422 FAMILY_REQUIRED`, `422 INVALID_CURSOR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(CheckIn, filter, request, "title state dueAt graceMinutes completedAt familyRecipientIds", (x: any) => ({ id: String(x._id), title: x.title, state: x.state, dueAt: isoOrNull(x.dueAt), graceMinutes: x.graceMinutes, completedAt: isoOrNull(x.completedAt), familyRecipientCount: x.familyRecipientIds?.length ?? 0 })), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/check-ins/route.ts`

#### `POST /api/v1/check-ins`

Create check in.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 20 requests/min per user (checkin-create)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 TOO_MANY_CHECK_INS`, `422 DUE_IN_THE_PAST`, `422 FAMILY_RECIPIENT_NOT_ALLOWED`, `422 FAMILY_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const dueAt = new Date(body.dueAt); if (dueAt.getTime() < Date.now() - 60_000) throw new HttpError(422, "DUE_IN_THE_PAST", "dueAt must be in the future."); if ((await CheckIn.countDocuments({ ownerId: ctx.userId, state: { $in: ["scheduled", "reminded", "snoozed"] } })) >= 50) throw new HttpError(409, "TOO_MANY_CHECK_INS", "You have too many open check-ins. Complete or cancel some first."); let familyId: ReturnType<typeof objectId> | undefined; const familyRecipientIds = [...new Set(body.familyRecipientIds.map((id) => objectId(id, "Family recipient")))]; if (familyRecipientIds.length) { if (!body.familyId) throw new HttpError(422, "FAMILY_REQUIRED", "Select a family for family check-in alerts."); familyId = objectId(body.familyId, "Family"); if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) throw new HttpError(404, "NOT_FOUND", "Family not found."); if (!(await hasConsent(ctx.userId, "family-emergency-alerts"))) throw new HttpError(403, "CONSENT_REQUIRED", "Grant consent to family alerts before notifying family members."); const optedIn = aw …
  ```
- **Success `data`:**

  ```ts
  { id: String(checkIn._id), state: checkIn.state, dueAt: checkIn.dueAt.toISOString(), familyRecipientCount: familyRecipientIds.length }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/check-ins/route.ts`

#### `PATCH /api/v1/check-ins/{checkInId}`

Edits a check-in that has not yet started escalating. Moving the time resets it to scheduled.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `checkInId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 INVALID_STATE`, `422 DUE_IN_THE_PAST`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/check-ins/[checkInId]/route.ts`

#### `POST /api/v1/check-ins/{checkInId}/cancel`

Cancel (check in).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `checkInId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { state: "cancelled" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/check-ins/[checkInId]/cancel/route.ts`

#### `POST /api/v1/check-ins/{checkInId}/complete`

"I'm safe": ends the check-in and stops any escalation.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `checkInId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/check-ins/[checkInId]/complete/route.ts`

#### `POST /api/v1/check-ins/{checkInId}/snooze`

Postpones a check-in. At most 3 snoozes, so a snooze can never be used to avoid ever checking in.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `checkInId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 SNOOZE_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/check-ins/[checkInId]/snooze/route.ts`

#### `GET /api/v1/device-events`

List device events.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `409 IDEMPOTENCY_CONFLICT`, `409 NO_CURRENT_DEVICE`, `422 AUTO_CONFIRM_NOT_APPLICABLE`, `422 INVALID_CONFIRMATION_MODE`, `422 INVALID_CURSOR`, `422 INVALID_TIMESTAMP`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(DeviceEvent, { userId: ctx.userId }, request, "type state occurredAt emergencyId createdAt", dto), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/device-events/route.ts`

#### `POST /api/v1/device-events`

Confirmed hardware gestures and crash/fall only. Requires `auto-sos` consent.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `409 IDEMPOTENCY_CONFLICT`, `409 NO_CURRENT_DEVICE`, `422 AUTO_CONFIRM_NOT_APPLICABLE`, `422 INVALID_CONFIRMATION_MODE`, `422 INVALID_TIMESTAMP`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/device-events/route.ts`

#### `POST /api/v1/device-events/{eventId}/auto-confirm`

The app calls this when the safety countdown reaches zero with no answer. It works only for an event that was armed with `autoConfirmAfterSeconds` under the `auto-sos` consent, only after the deadline, and only while the person has not answered.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `eventId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `409 COUNTDOWN_NOT_FINISHED`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/device-events/[eventId]/auto-confirm/route.ts`

#### `POST /api/v1/device-events/{eventId}/confirm`

The person says "yes, I need help". Only then is an emergency created from the event.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `eventId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/device-events/[eventId]/confirm/route.ts`

#### `POST /api/v1/device-events/{eventId}/dismiss`

"I'm fine": the suspected event is closed and no one is alerted.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `eventId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/device-events/[eventId]/dismiss/route.ts`

#### `GET /api/v1/devices`

Signed-in devices (each one is a session family).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Source:** `src/app/api/v1/devices/route.ts`

#### `PATCH /api/v1/devices/{deviceId}`

`deviceId` may be `current`.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `deviceId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/devices/[deviceId]/route.ts`

#### `DELETE /api/v1/devices/{deviceId}`

`deviceId` may be `current`.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `deviceId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/devices/[deviceId]/route.ts`

#### `PUT /api/v1/devices/{deviceId}/push-token`

Registers or rotates the push token. The token is stored encrypted and is never returned.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `deviceId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/devices/[deviceId]/push-token/route.ts`

#### `DELETE /api/v1/devices/{deviceId}/push-token`

Delete or revoke push token.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `deviceId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { registered: false }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/devices/[deviceId]/push-token/route.ts`

#### `GET /api/v1/emergencies`

List emergencies.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `409 IDEMPOTENCY_CONFLICT`, `422 INVALID_CURSOR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  page, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/emergencies/route.ts`

#### `POST /api/v1/emergencies`

Create emergency.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Idempotency:** `Idempotency-Key` header required.
- **Rate limit:** 20 requests/min per user (emergency-create)
- **Side effects:** Creates an emergency and queues alerts to consenting trusted contacts. Does not contact emergency services.
- **Errors:** `400 IDEMPOTENCY_KEY_REQUIRED`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 IDEMPOTENCY_CONFLICT`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const key = requireIdempotencyKey(request); try { const result = await createEmergency({ id: ctx.userId, displayName: ctx.user.displayName, vipActive: ctx.user.vipActive }, body, key); return success(result, ctx.requestId); } catch (error) { if ((error as { code?: number }).code === 11000) throw new HttpError(409, "IDEMPOTENCY_CONFLICT", "A duplicate event was already created."); throw error; }
  ```
- **Success `data`:**

  ```ts
  result, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/emergencies/route.ts`

#### `GET /api/v1/emergencies/{emergencyId}`

`emergencyId` may be `current` (the newest active event). Delivery states come from the provider, never assumed.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Source:** `src/app/api/v1/emergencies/[emergencyId]/route.ts`

#### `POST /api/v1/emergencies/{emergencyId}/cancel`

Owner cancels (for example a false alarm). Everyone who was alerted is told it was cancelled.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/emergencies/[emergencyId]/cancel/route.ts`

#### `GET /api/v1/emergencies/{emergencyId}/recipients`

Who was alerted and what happened. "queued" or "sent" is not "seen": only an acknowledgement is a person's response.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Source:** `src/app/api/v1/emergencies/[emergencyId]/recipients/route.ts`

#### `POST /api/v1/emergencies/{emergencyId}/recipients/{recipientId}/acknowledge`

A registered contact responds to an alert. Only that exact recipient can respond, and the owner is told what they said.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`, `recipientId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/emergencies/[emergencyId]/recipients/[recipientId]/acknowledge/route.ts`

#### `POST /api/v1/emergencies/{emergencyId}/resend-email`

Create resend email.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`
- **Rate limit:** 5 requests/min per user (emergency-email-resend)
- **Side effects:** Writes an audit-log entry. Queues SMS/email/push delivery in the notification outbox (delivered by the scheduled job).
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 EMERGENCY_ENDED`, `409 NO_EMAIL_CONSENT`, `429 RATE_LIMITED`, `503 EMAIL_DELIVERY_UNAVAILABLE`, `503 SECURE_APP_URL_REQUIRED`
- **Success `data`:**

  ```ts
  { queued: recipients.length, expiresAt: expiresAt.toISOString() }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/emergencies/[emergencyId]/resend-email/route.ts`

#### `POST /api/v1/emergencies/{emergencyId}/resolve`

Owner marks an active emergency resolved; this is distinct from cancelling an alert.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/emergencies/[emergencyId]/resolve/route.ts`

#### `POST /api/v1/emergencies/{emergencyId}/updates`

While an SOS is active the app posts the newest position here (about every 15 seconds). Registered contacts read it from `GET /emergencies/incoming/{id}`; organizations that were granted the `location` scope see it on their open case. Nothing is kept as a track: only the latest position is stored.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 EMERGENCY_NOT_ACTIVE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/emergencies/[emergencyId]/updates/route.ts`

#### `GET /api/v1/emergencies/incoming`

Alerts that trusted contacts of other people sent to me (last 7 days, newest first). Active ones are listed first.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Source:** `src/app/api/v1/emergencies/incoming/route.ts`

#### `GET /api/v1/emergencies/incoming/{emergencyId}`

One alert as its recipient sees it. Only a person the owner alerted can read it. The latest position is returned only while the emergency is active, because the owner chose to include it in the SOS; each read is audited.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `emergencyId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Source:** `src/app/api/v1/emergencies/incoming/[emergencyId]/route.ts`

#### `POST /api/v1/emergencies/test`

Emergency Test Mode: a dry run of the SOS setup. Read-only: creates no emergency and sends no notification of any kind.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/emergencies/test/route.ts`

#### `GET /api/v1/families`

List families.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `409 TOO_MANY_FAMILIES`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: families.map((f) => ({ id: String(f._id), name: f.name, status: f.status, myRole: roles.get(String(f._id)) ?? "member" })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/route.ts`

#### `POST /api/v1/families`

Create family.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 10 requests/min per user (family-create)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 TOO_MANY_FAMILIES`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ name: z.string().trim().min(2).max(100) })); if ((await Family.countDocuments({ ownerId: ctx.userId, status: "active" })) >= entitlementsFor(ctx.user).maxOwnedFamilies) throw new HttpError(409, "TOO_MANY_FAMILIES", `Your plan allows you to own ${entitlementsFor(ctx.user).maxOwnedFamilies} families.`); const family = await Family.create({ name, ownerId: ctx.userId, status: "active" }); await FamilyMember.create({ familyId: family._id, userId: ctx.userId, role: "owner", state: "active" }); return success({ id: String(family._id), name: family.name }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(family._id), name: family.name }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/route.ts`

#### `GET /api/v1/families/{familyId}`

Get one family.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { id: String(id), name: family.name, myRole: membership.role, isOwner: String(family.ownerId) === ctx.userId }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/route.ts`

#### `PATCH /api/v1/families/{familyId}`

Update family.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ name: z.string().trim().min(2).max(100) })); if (!(await FamilyMember.exists({ familyId: id, userId: ctx.userId, state: "active", role: { $in: ["owner", "admin"] } }))) throw new HttpError(403, "FORBIDDEN", "Only the owner or an administrator can rename the family."); const family = await Family.findOneAndUpdate({ _id: id, status: "active" }, { $set: { name } }, { new: true }); if (!family) throw new HttpError(404, "NOT_FOUND", "Family not found."); return success({ id: String(id), name: family.name }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(id), name: family.name }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/route.ts`

#### `GET /api/v1/families/{familyId}/alert-preferences`

List alert preferences.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { sos: member.familyAlertPreferences?.sos === true, checkIns: member.familyAlertPreferences?.checkIns === true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/alert-preferences/route.ts`

#### `PATCH /api/v1/families/{familyId}/alert-preferences`

Update alert preference.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const familyId = objectId((await params).familyId, "Family"); const member = await FamilyMember.findOne({ familyId, userId: ctx.userId, state: "active" }); if (!member) throw new HttpError(404, "NOT_FOUND", "Family not found."); if (Object.values(body).some(Boolean) && !(await hasConsent(ctx.userId, "family-emergency-alerts"))) { throw new HttpError(403, "CONSENT_REQUIRED", "Grant consent to family alerts before enabling them."); } if (body.sos !== undefined) member.set("familyAlertPreferences.sos", body.sos); if (body.checkIns !== undefined) member.set("familyAlertPreferences.checkIns", body.checkIns); await member.save(); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.alert_preferences.changed", resourceType: "family_member", resourceId: String(member._id), requestId: ctx.requestId, metadata: body, }); const preferences = member.get("familyAlertPreferences") as { sos?: boolean; checkIns?: boolean }; return success({ sos: preferences.sos === true, checkIns: preferences.checkIns === true }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { sos: preferences.sos === true, checkIns: preferences.checkIns === true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/alert-preferences/route.ts`

#### `GET /api/v1/families/{familyId}/invitations`

List invitations.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 ALREADY_MEMBER`, `409 TOO_MANY_INVITATIONS`, `422 SELF_INVITE_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: items.map((i) => ({ id: String(i._id), role: i.role, state: i.state === "pending" && i.expiresAt <= new Date() ? "expired" : i.state, expiresAt: i.expiresAt.toISOString() })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/invitations/route.ts`

#### `POST /api/v1/families/{familyId}/invitations`

Create invitation.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 10 requests/min per user (family-invite)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry. Queues SMS/email/push delivery in the notification outbox (delivered by the scheduled job).
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 ALREADY_MEMBER`, `409 TOO_MANY_INVITATIONS`, `422 SELF_INVITE_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const id = objectId((await params).familyId, "Family"); const family = await Family.findOne({ _id: id, status: "active" }).lean() as { _id: unknown; name: string } | null; if (!family) throw new HttpError(404, "NOT_FOUND", "Family not found."); await requireManager(id, ctx.userId); if (body.phone === ctx.user.phone) throw new HttpError(422, "SELF_INVITE_NOT_ALLOWED", "You cannot invite your own number."); if ((await FamilyInvitation.countDocuments({ familyId: id, state: "pending", expiresAt: { $gt: new Date() } })) >= entitlementsFor(ctx.user).maxFamilyPendingInvitations) throw new HttpError(409, "TOO_MANY_INVITATIONS", "This family has 20 pending invitations. Revoke some first."); const invitee = await User.findOne({ phone: body.phone, status: "active" }).select("_id").lean() as { _id: unknown } | null; if (invitee && (await FamilyMember.exists({ familyId: id, userId: invitee._id, state: "active" }))) throw new HttpError(409, "ALREADY_MEMBER", "This person is already a family member."); const hash = createHash("sha256").update(body.phone).digest("hex"); const existing = awa …
  ```
- **Success `data`:**

  ```ts
  { id: String(existing._id), state: "pending", expiresAt: existing.expiresAt.toISOString(), repeated: true }, ctx.requestId); const invitation = await FamilyInvitation.create({ familyId: id, invitedBy: ctx.userId, inviteeId: invitee?._id ?? null, inviteePhoneHash: hash, role: body.role, state: "pending", expiresAt: new Date(Date.now() + 7 * 86_400_000) }); await AuditLog.create({ actorId: ctx.userId, actorType: "user" …
  ```
- **Source:** `src/app/api/v1/families/[familyId]/invitations/route.ts`

#### `DELETE /api/v1/families/{familyId}/invitations/{invitationId}`

Revokes a pending invitation.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `invitationId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/families/[familyId]/invitations/[invitationId]/route.ts`

#### `GET /api/v1/families/{familyId}/invite-links`

Active single-use invitation links (never the codes themselves).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 TOO_MANY_INVITE_LINKS`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/families/[familyId]/invite-links/route.ts`

#### `POST /api/v1/families/{familyId}/invite-links`

Active single-use invitation links (never the codes themselves).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 TOO_MANY_INVITE_LINKS`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/families/[familyId]/invite-links/route.ts`

#### `DELETE /api/v1/families/{familyId}/invite-links/{linkId}`

Revoke an unused invitation link so its code or QR code stops working.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `linkId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/families/[familyId]/invite-links/[linkId]/route.ts`

#### `GET /api/v1/families/{familyId}/journeys`

List journeys.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 60 requests/min per user (family-journeys-read)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `404 NOT_FOUND`, `409 TOO_MANY_JOURNEYS`, `422 INVALID_ETA`, `422 INVALID_RECIPIENTS`, `422 LOCATION_TIMESTAMP_INVALID`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: visible.map((journey) => { const point = journey.latestPoint?.capturedAt && Number.isFinite(journey.latestPoint.lat) && Number.isFinite(journey.latestPoint.lng) ? { lat: journey.latestPoint.lat as number, lng: journey.latestPoint.lng as number, accuracy: journey.precision === "precise" ? journey.latestPoint.accuracy ?? null : null, capturedAt: journey.latestPoint.capturedAt.toISOString(), } : null; return {  …
  ```
- **Source:** `src/app/api/v1/families/[familyId]/journeys/route.ts`

#### `POST /api/v1/families/{familyId}/journeys`

Create journey.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 10 requests/min per user (family-journey-create)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 TOO_MANY_JOURNEYS`, `422 INVALID_ETA`, `422 INVALID_RECIPIENTS`, `422 LOCATION_TIMESTAMP_INVALID`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  createSchema); const familyId = objectId((await params).familyId, "Family"); if (!(await Family.exists({ _id: familyId, status: "active" })) || !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) { throw new HttpError(404, "NOT_FOUND", "Family not found."); } const recipientIds = [...new Set(body.recipientIds)]; if (recipientIds.includes(ctx.userId)) throw new HttpError(422, "INVALID_RECIPIENTS", "You cannot share a journey with yourself."); const activeRecipients = await FamilyMember.countDocuments({ familyId, userId: { $in: recipientIds }, state: "active" }); if (activeRecipients !== recipientIds.length) throw new HttpError(422, "INVALID_RECIPIENTS", "Every recipient must be an active member of this family."); if (!(await hasConsent(ctx.userId, "family-location-sharing"))) { throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before sharing a journey."); } if ((await FamilyJourney.countDocuments({ familyId, ownerId: ctx.userId, state: "active", expiresAt: { $gt: new Date() } })) >= 10) { throw new HttpError(409, "TOO_MANY …
  ```
- **Success `data`:**

  ```ts
  { id: String(journey._id), state: journey.state, expiresAt: journey.expiresAt.toISOString() }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/journeys/route.ts`

#### `PATCH /api/v1/families/{familyId}/journeys/{journeyId}`

Update journey.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `journeyId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ state: z.enum(["completed", "cancelled"]) })); const { familyId: rawFamilyId, journeyId: rawJourneyId } = await params; const familyId = objectId(rawFamilyId, "Family"); const journeyId = objectId(rawJourneyId, "Journey"); if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) { throw new HttpError(404, "NOT_FOUND", "Family not found."); } const journey = await FamilyJourney.findOneAndUpdate( { _id: journeyId, familyId, ownerId: ctx.userId, state: "active", expiresAt: { $gt: new Date() } }, { $set: { state, completedAt: new Date() }, $unset: { latestPoint: "" } }, { new: true }, ); if (!journey) throw new HttpError(404, "NOT_FOUND", "Active journey not found."); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: state === "completed" ? "family.journey.completed" : "family.journey.cancelled", resourceType: "family_journey", resourceId: String(journey._id), requestId: ctx.requestId, }); return success({ id: String(journey._id), state: journey.state }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(journey._id), state: journey.state }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/journeys/[journeyId]/route.ts`

#### `POST /api/v1/families/{familyId}/journeys/{journeyId}/updates`

Create update.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `journeyId`
- **Rate limit:** 60 requests/min per user (family-journey-update)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 JOURNEY_INACTIVE`, `422 LOCATION_TIMESTAMP_INVALID`, `422 VALIDATION_ERROR`, `429 LOCATION_UPDATE_TOO_FREQUENT`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  coordinateSchema); const { familyId: rawFamilyId, journeyId: rawJourneyId } = await params; const familyId = objectId(rawFamilyId, "Family"); const journeyId = objectId(rawJourneyId, "Journey"); const journey = await FamilyJourney.findOne({ _id: journeyId, familyId, ownerId: ctx.userId }); if (!journey || !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) { throw new HttpError(404, "NOT_FOUND", "Journey not found."); } if (journey.state !== "active" || journey.expiresAt <= new Date()) throw new HttpError(409, "JOURNEY_INACTIVE", "This journey is not active."); if (!(await hasConsent(ctx.userId, "family-location-sharing"))) { await FamilyJourney.updateOne({ _id: journey._id }, { $set: { state: "cancelled", completedAt: new Date() }, $unset: { latestPoint: "" } }); throw new HttpError(403, "CONSENT_REQUIRED", "Family location-sharing consent has been withdrawn."); } const capturedAt = point.capturedAt ? new Date(point.capturedAt) : new Date(); if (!isFamilyLocationTimestampValid(capturedAt)) throw new HttpError(422, "LOCATION_TIMESTAMP_INVALID", "The locat …
  ```
- **Success `data`:**

  ```ts
  { updated: true, capturedAt: capturedAt.toISOString() }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/journeys/[journeyId]/updates/route.ts`

#### `POST /api/v1/families/{familyId}/leave`

Leave (family).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 OWNER_TRANSFER_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ reason: z.string().trim().max(500).optional() })); const id = objectId((await params).familyId, "Family"); const family = await Family.findById(id).select("ownerId").lean() as { ownerId: unknown } | null; if (!family) throw new HttpError(404, "NOT_FOUND", "Family not found."); if (String(family.ownerId) === ctx.userId) throw new HttpError(409, "OWNER_TRANSFER_REQUIRED", "The owner must transfer ownership before leaving."); const membership = await FamilyMember.findOneAndUpdate({ familyId: id, userId: ctx.userId, state: "active" }, { $set: { state: "left" } }); if (!membership) throw new HttpError(404, "NOT_FOUND", "Active family membership not found."); await revokeFamilyLocationAccess(String(id), ctx.userId); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "family.member.left", resourceType: "family", resourceId: String(id), reason: reason ?? "Member left", requestId: ctx.requestId }); return success({ id: String(id), left: true }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(id), left: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/leave/route.ts`

#### `GET /api/v1/families/{familyId}/location-shares`

List location shares.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `404 NOT_FOUND`, `409 TOO_MANY_FAMILY_SHARES`, `422 INVALID_RECIPIENTS`, `422 LOCATION_TIMESTAMP_INVALID`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: shares.map((share) => ({ id: String(share._id), recipientCount: share.recipientIds.length, precision: share.precision, state: (share.expiresAt <= now && (share.state === "active" || share.state === "paused")) ? "expired" : share.state, expiresAt: share.expiresAt.toISOString(), createdAt: share.createdAt.toISOString(), })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/location-shares/route.ts`

#### `POST /api/v1/families/{familyId}/location-shares`

Create location share.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 10 requests/min per user (family-location-share-create)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 TOO_MANY_FAMILY_SHARES`, `422 INVALID_RECIPIENTS`, `422 LOCATION_TIMESTAMP_INVALID`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  createSchema); const familyId = objectId((await params).familyId, "Family"); if (!(await Family.exists({ _id: familyId, status: "active" })) || !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) { throw new HttpError(404, "NOT_FOUND", "Family not found."); } const recipientIds = [...new Set(body.recipientIds)]; if (recipientIds.includes(ctx.userId)) throw new HttpError(422, "INVALID_RECIPIENTS", "You cannot share your location with yourself."); const activeRecipients = await FamilyMember.countDocuments({ familyId, userId: { $in: recipientIds }, state: "active", }); if (activeRecipients !== recipientIds.length) throw new HttpError(422, "INVALID_RECIPIENTS", "Every recipient must be an active member of this family."); if (!(await hasConsent(ctx.userId, "family-location-sharing"))) { throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before sharing your location."); } if ((await FamilyLocationShare.countDocuments({ ownerId: ctx.userId, familyId, state: { $in: ["active", "paused"] }, expiresAt: { $gt: new Date() }, })) >= 10) …
  ```
- **Success `data`:**

  ```ts
  { id: String(share._id), state: share.state, precision: share.precision, expiresAt: share.expiresAt.toISOString() }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/location-shares/route.ts`

#### `PATCH /api/v1/families/{familyId}/location-shares/{shareId}`

Update location share.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `shareId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 LOCATION_SHARE_INACTIVE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  updateSchema); const { familyId: rawFamilyId, shareId: rawShareId } = await params; const familyId = objectId(rawFamilyId, "Family"); const shareId = objectId(rawShareId, "Location share"); const share = await FamilyLocationShare.findOne({ _id: shareId, familyId, ownerId: ctx.userId }); if (!share) throw new HttpError(404, "NOT_FOUND", "Family location share not found."); if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) { throw new HttpError(404, "NOT_FOUND", "Family location share not found."); } if (share.state === "stopped" || share.state === "expired" || share.expiresAt <= new Date()) { throw new HttpError(409, "LOCATION_SHARE_INACTIVE", "This family location share cannot be changed."); } if (body.state === "active" && !(await hasConsent(ctx.userId, "family-location-sharing"))) { throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before resuming."); } const unsetLatest = body.state === "paused" || (body.precision !== undefined && body.precision !== share.precision); await FamilyLocationShare.updateOne({ _id: sha …
  ```
- **Success `data`:**

  ```ts
  { id: String(share._id), state: body.state ?? share.state, precision: body.precision ?? share.precision, latestPointCleared: unsetLatest }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/location-shares/[shareId]/route.ts`

#### `DELETE /api/v1/families/{familyId}/location-shares/{shareId}`

Delete or revoke location share.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `shareId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 LOCATION_SHARE_INACTIVE`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: String(share._id), state: share.state }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/location-shares/[shareId]/route.ts`

#### `POST /api/v1/families/{familyId}/location-shares/{shareId}/updates`

Create update.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `shareId`
- **Rate limit:** 60 requests/min per user (family-location-update)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 LOCATION_SHARE_INACTIVE`, `422 LOCATION_TIMESTAMP_INVALID`, `422 VALIDATION_ERROR`, `429 LOCATION_UPDATE_TOO_FREQUENT`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  coordinateSchema); const { familyId: rawFamilyId, shareId: rawShareId } = await params; const familyId = objectId(rawFamilyId, "Family"); const shareId = objectId(rawShareId, "Location share"); const share = await FamilyLocationShare.findOne({ _id: shareId, familyId, ownerId: ctx.userId }); if (!share) throw new HttpError(404, "NOT_FOUND", "Family location share not found."); if (!(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) { throw new HttpError(404, "NOT_FOUND", "Family location share not found."); } if (share.state !== "active" || share.expiresAt <= new Date()) { throw new HttpError(409, "LOCATION_SHARE_INACTIVE", "This family location share is not active."); } if (!(await hasConsent(ctx.userId, "family-location-sharing"))) { await FamilyLocationShare.updateOne({ _id: share._id }, { $set: { state: "stopped", revokedAt: new Date() }, $unset: { latestPoint: "" }, }); throw new HttpError(403, "CONSENT_REQUIRED", "Family location-sharing consent has been withdrawn."); } const capturedAt = point.capturedAt ? new Date(point.capturedAt) : new Date(); if …
  ```
- **Success `data`:**

  ```ts
  { updated: true, capturedAt: capturedAt.toISOString() }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/location-shares/[shareId]/updates/route.ts`

#### `GET /api/v1/families/{familyId}/locations`

List locations.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 60 requests/min per user (family-location-read)
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: visibleShares.map((share) => { const point = share.latestPoint?.capturedAt && Number.isFinite(share.latestPoint.lat) && Number.isFinite(share.latestPoint.lng) ? { lat: share.latestPoint.lat as number, lng: share.latestPoint.lng as number, accuracy: share.precision === "precise" ? share.latestPoint.accuracy ?? null : null, capturedAt: share.latestPoint.capturedAt.toISOString(), } : null; return { id: String(s …
  ```
- **Source:** `src/app/api/v1/families/[familyId]/locations/route.ts`

#### `GET /api/v1/families/{familyId}/members`

List members.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { items: members.map((m) => ({ id: String(m._id), userId: String(m.userId), displayName: names.get(String(m.userId)) ?? "User", role: m.role, joinedAt: m.joinedAt.toISOString(), isMe: String(m.userId) === ctx.userId, familyAlertPreferences: { sos: m.familyAlertPreferences?.sos === true, checkIns: m.familyAlertPreferences?.checkIns === true, }, })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/members/route.ts`

#### `PATCH /api/v1/families/{familyId}/members/{memberId}`

Owner changes a member's role. The owner role moves only through ownership transfer.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `memberId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 OWNER_CANNOT_BE_REMOVED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/families/[familyId]/members/[memberId]/route.ts`

#### `DELETE /api/v1/families/{familyId}/members/{memberId}`

Delete or revoke member.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `memberId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 OWNER_CANNOT_BE_REMOVED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { removed: true, memberId }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/members/[memberId]/route.ts`

#### `GET /api/v1/families/{familyId}/safe-places`

List safe places.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 60 requests/min per user (family-safe-places-read)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `404 NOT_FOUND`, `409 TOO_MANY_SAFE_PLACES`, `422 INVALID_RECIPIENTS`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: visiblePlaces.map((place) => ({ id: String(place._id), ownerId: String(place.ownerId), ownerName: names.get(String(place.ownerId)) ?? "Family member", name: place.name, category: place.category, precision: place.precision, lat: place.lat, lng: place.lng, radiusMeters: place.radiusMeters, updatedAt: place.updatedAt.toISOString(), })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/safe-places/route.ts`

#### `POST /api/v1/families/{familyId}/safe-places`

Create safe place.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 10 requests/min per user (family-safe-place-create)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 TOO_MANY_SAFE_PLACES`, `422 INVALID_RECIPIENTS`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  createSchema); const familyId = objectId((await params).familyId, "Family"); if (!(await Family.exists({ _id: familyId, status: "active" })) || !(await FamilyMember.exists({ familyId, userId: ctx.userId, state: "active" }))) { throw new HttpError(404, "NOT_FOUND", "Family not found."); } if (!(await hasConsent(ctx.userId, "family-location-sharing"))) { throw new HttpError(403, "CONSENT_REQUIRED", "Grant family location-sharing consent before sharing a safe place."); } if ((await FamilySafePlace.countDocuments({ familyId, ownerId: ctx.userId, state: "active" })) >= 50) { throw new HttpError(409, "TOO_MANY_SAFE_PLACES", "Remove an existing safe place before creating another."); } const recipientIds = [...new Set(body.recipientIds)]; if (recipientIds.includes(ctx.userId)) throw new HttpError(422, "INVALID_RECIPIENTS", "You cannot share a safe place with yourself."); const activeRecipientCount = await FamilyMember.countDocuments({ familyId, userId: { $in: recipientIds }, state: "active", }); if (activeRecipientCount !== recipientIds.length) { throw new HttpError(422, "INVALID_RECIPIENTS" …
  ```
- **Success `data`:**

  ```ts
  { id: String(place._id), category: place.category, precision: place.precision }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/safe-places/route.ts`

#### `DELETE /api/v1/families/{familyId}/safe-places/{safePlaceId}`

Delete or revoke safe place.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`, `safePlaceId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: String(place._id), removed: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/[familyId]/safe-places/[safePlaceId]/route.ts`

#### `POST /api/v1/families/{familyId}/transfer-ownership`

Owner hands the family to another active member. Needs the owner's password; the previous owner becomes an administrator.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `familyId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `409 CONFLICT`, `422 INVALID_TARGET`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/families/[familyId]/transfer-ownership/route.ts`

#### `GET /api/v1/families/invitations`

Invitations addressed to the signed-in person's phone number.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Source:** `src/app/api/v1/families/invitations/route.ts`

#### `POST /api/v1/families/invitations/{invitationId}/accept`

Accept (invitation).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `invitationId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 INVITATION_NOT_FOUND`, `404 NOT_FOUND`, `409 FAMILY_UNAVAILABLE`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { familyId: String(invitation.familyId), joined: true, role: invitation.role }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/invitations/[invitationId]/accept/route.ts`

#### `POST /api/v1/families/invitations/{invitationId}/decline`

Decline (invitation).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `invitationId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 INVITATION_NOT_FOUND`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { invitationId: String(invitation._id), declined: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/families/invitations/[invitationId]/decline/route.ts`

#### `POST /api/v1/families/join`

Join a family with a single-use code from a link or QR code. The person is a plain member and shares NO location until they separately consent.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 INVITE_NOT_FOUND`, `409 ALREADY_MEMBER`, `409 FAMILY_UNAVAILABLE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/families/join/route.ts`

#### `GET /api/v1/incidents`

List incidents.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `422 INVALID_CURSOR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(Incident, { reporterId: ctx.userId }, request, "category status createdAt", (x: any) => ({ id: String(x._id), category: x.category, status: x.status, createdAt: isoOrNull(x.createdAt) })), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/incidents/route.ts`

#### `POST /api/v1/incidents`

Create incident.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 5 requests/min per user (incident-create)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const report = await Incident.create({ reporterId: ctx.userId, category: body.category, description: body.description, status: "submitted", priority: "normal" }); return success({ id: String(report._id), status: "submitted" }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(report._id), status: "submitted" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/incidents/route.ts`

#### `GET /api/v1/incidents/{incidentId}`

Get one incident.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `incidentId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { id: String(doc._id), category: doc.category, description: doc.description, status: doc.status, createdAt: doc.createdAt.toISOString(), needsInformation: doc.status === "more-information", outcome: closed ? doc.resolutionReason ?? null : null, additionalInformation: (doc.additionalInfo ?? []).map((i: any) => ({ text: i.text, at: i.at.toISOString() })), }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/incidents/[incidentId]/route.ts`

#### `POST /api/v1/incidents/{incidentId}/attachments`

Create attachment.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `incidentId`
- **Rate limit:** 5 requests/min per user (incident-attachment)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `400 INVALID_UPLOAD`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 ATTACHMENT_LIMIT_OR_CLOSED`, `422 ATTACHMENT_REQUIRED`, `429 RATE_LIMITED`, `503 ATTACHMENT_CLEANUP_FAILED`
- **Success `data`:**

  ```ts
  { id: attachmentId, filename: stored.filename, contentType: stored.contentType, size: stored.size, scanStatus: "clean" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/incidents/[incidentId]/attachments/route.ts`

#### `POST /api/v1/incidents/{incidentId}/information`

Supplies the extra detail a moderator asked for; the report returns to review.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `incidentId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/incidents/[incidentId]/information/route.ts`

#### `GET /api/v1/location-shares`

List location shares.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `409 TOO_MANY_SHARES`, `422 INVALID_CURSOR`, `422 RECIPIENT_NOT_ALLOWED`, `422 SHARE_TOO_LONG`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(LocationShare, { ownerId: ctx.userId }, request, "purpose precision state recipientIds expiresAt createdAt", dto), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/location-shares/route.ts`

#### `POST /api/v1/location-shares`

Starts a time-limited share. Every recipient must be one of your active trusted contacts who consented, so a share can never be pushed onto an arbitrary account. Nothing is shared by family membership alone.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `409 TOO_MANY_SHARES`, `422 RECIPIENT_NOT_ALLOWED`, `422 SHARE_TOO_LONG`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/location-shares/route.ts`

#### `PATCH /api/v1/location-shares/{shareId}`

Pause/resume, change precision, or extend. A share can never run longer than the plan limit (24 hours free, 72 hours VIP) from its start.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `shareId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 SHARE_TOO_LONG`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/location-shares/[shareId]/route.ts`

#### `GET /api/v1/location-shares/{shareId}/access-log`

Who looked at your location and when. Only the owner can read it.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `shareId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Source:** `src/app/api/v1/location-shares/[shareId]/access-log/route.ts`

#### `GET /api/v1/location-shares/{shareId}/latest`

Latest position for the owner or a current recipient. Expired, stopped and paused shares never return a position, a recipient whose consent was withdrawn is refused, "approximate" shares are rounded to roughly 1 km, and each recipient read is written to the access log the owner can review.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `shareId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/location-shares/[shareId]/latest/route.ts`

#### `POST /api/v1/location-shares/{shareId}/stop`

Stop (location share).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `shareId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ reason: z.string().trim().max(500).optional() })); const share = await LocationShare.findOneAndUpdate({ _id: objectId((await params).shareId, "Location share"), ownerId: ctx.userId, state: { $in: ["active", "paused"] } }, { $set: { state: "stopped", revokedAt: new Date() } }, { new: true }); if (!share) throw new HttpError(404, "NOT_FOUND", "Active location share not found."); return success({ id: String(share._id), state: "stopped", revokedAt: share.revokedAt }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(share._id), state: "stopped", revokedAt: share.revokedAt }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/location-shares/[shareId]/stop/route.ts`

#### `POST /api/v1/location-shares/{shareId}/updates`

The owner's app posts positions while a share is active. One point per second at most; old points expire after 30 days.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `shareId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 LOCATION_SHARE_INACTIVE`, `422 LOCATION_TIMESTAMP_INVALID`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/location-shares/[shareId]/updates/route.ts`

#### `GET /api/v1/location-shares/incoming`

Location shares other people started with me that are still running. Open one with `GET /location-shares/{id}/latest`.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Source:** `src/app/api/v1/location-shares/incoming/route.ts`

#### `GET /api/v1/notification-preferences`

List notification preferences.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Success `data`:**

  ```ts
  { preferences: item?.preferences ?? {} }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/notification-preferences/route.ts`

#### `PUT /api/v1/notification-preferences`

Per-type switches. Safety alerts about your own emergencies are not affected by these.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/notification-preferences/route.ts`

#### `GET /api/v1/notifications`

List notifications.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Query parameters:** `unread`
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `422 INVALID_CURSOR`
- **Success `data`:**

  ```ts
  page, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/notifications/route.ts`

#### `DELETE /api/v1/notifications/{notificationId}`

Delete or revoke notification.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `notificationId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { deleted: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/notifications/[notificationId]/route.ts`

#### `POST /api/v1/notifications/read`

Marks notifications read. Always scoped to the caller, so another user's ids simply match nothing.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/notifications/read/route.ts`

#### `GET /api/v1/notifications/unread-count`

List unread count.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Success `data`:**

  ```ts
  { unread: await InAppNotification.countDocuments({ userId: ctx.userId, readAt: null }) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/notifications/unread-count/route.ts`

#### `GET /api/v1/organization-requests`

List organization requests.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `404 NOT_FOUND`, `409 IDEMPOTENCY_CONFLICT`, `409 ORGANIZATION_UNAVAILABLE`, `409 TOO_MANY_OPEN_REQUESTS`, `422 INVALID_CURSOR`, `422 LOCATION_REQUIRED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { ...page, items: page.items.map((i) => ({ ...i, organizationName: orgs.get(i.organizationId) ?? null })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/organization-requests/route.ts`

#### `POST /api/v1/organization-requests`

Asks a verified organization for help. This creates a request for the organization's team to review; it is not emergency-service dispatch and nothing is shared beyond the scopes the person chose.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 IDEMPOTENCY_CONFLICT`, `409 ORGANIZATION_UNAVAILABLE`, `409 TOO_MANY_OPEN_REQUESTS`, `422 LOCATION_REQUIRED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/organization-requests/route.ts`

#### `GET /api/v1/organization-requests/{requestId}`

Get one organization request.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `requestId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { id: String(doc._id), state: doc.state, dataScope: doc.dataScope, note: doc.note ?? null, createdAt: doc.createdAt.toISOString(), organization: org ? { id: String(doc.organizationId), name: org.name, orgType: org.orgType, phone: org.phone ?? null } : null, updates: updates.map((u) => ({ id: String(u._id), kind: u.kind, toState: u.toState ?? null, note: u.kind === "status" ? null : u.note ?? null, etaMinutes: u.etaMi …
  ```
- **Source:** `src/app/api/v1/organization-requests/[requestId]/route.ts`

#### `POST /api/v1/organization-requests/{requestId}/cancel`

Cancel (organization request).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `requestId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Appends to the case timeline.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: String(id), state: "cancelled" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/organization-requests/[requestId]/cancel/route.ts`

#### `GET /api/v1/organizations/{organizationId}`

Get one organization.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `organizationId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  orgPublicDto(org), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/organizations/[organizationId]/route.ts`

#### `GET /api/v1/organizations/nearby`

Verified organizations near a point. Listing never implies that an organization will respond.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Query (Zod):**

  ```ts
  z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180), radiusKm: z.coerce.number().min(0.5).max(100).default(15), type: z.enum(["hospital", "ambulance", "police", "support-point", "other"]).optional(), })
  ```
- **Source:** `src/app/api/v1/organizations/nearby/route.ts`

#### `GET /api/v1/peer-support/availability`

List availability.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `422 ADULT_ATTESTATION_REQUIRED`, `422 LOCATION_REQUIRED`, `422 TOPIC_REQUIRED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { available: active, adultAttested: Boolean(profile?.adultAttestedAt && adultConsent), topics: active ? profile?.topics ?? [] : [], availableUntil: active ? profile?.availableUntil?.toISOString() ?? null : null, consents: { peerSupport: adultConsent, approximateLocation: locationConsent }, notice: "Peer support is for adults and non-emergency situations. It is not therapy, a crisis service or emergency dispatch.", }, …
  ```
- **Source:** `src/app/api/v1/peer-support/availability/route.ts`

#### `PUT /api/v1/peer-support/availability`

Set availability.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 10 requests/min per user (peer-support-availability)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `422 ADULT_ATTESTATION_REQUIRED`, `422 LOCATION_REQUIRED`, `422 TOPIC_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); if (!body.available) { await PeerSupportProfile.updateOne( { userId: ctx.userId }, { $set: { available: false }, $unset: { matchPoint: 1, availableUntil: 1 } }, ); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "peer_support.availability_disabled", resourceType: "peer_support_profile", requestId: ctx.requestId, }); return success({ available: false }, ctx.requestId); } if (!body.adultAttestation) throw new HttpError(422, "ADULT_ATTESTATION_REQUIRED", "Confirm that you are at least 18 years old."); if (!body.topics.length) throw new HttpError(422, "TOPIC_REQUIRED", "Select at least one peer-support topic."); if (!body.location) throw new HttpError(422, "LOCATION_REQUIRED", "A current location is required to appear in nearby matches."); await requirePeerSupportConsents(ctx.userId); const availableUntil = new Date(Date.now() + 4 * 60 * 60 * 1000); const profile = await PeerSupportProfile.findOneAndUpdate( { userId: ctx.userId }, { $set: { available: true, adultAttestedAt: new Date(), topics: [...new Set(body.topics)], matchPoint: coarseMatchPoint(body.l …
  ```
- **Success `data`:**

  ```ts
  { available: false }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/availability/route.ts`

#### `GET /api/v1/peer-support/blocks`

List blocks.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `422 SELF_BLOCK_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: blocks.map((item) => ({ userId: String(item.blockedId), name: names.get(String(item.blockedId))?.trim().split(/\s+/)[0] ?? "Peer", createdAt: item.createdAt.toISOString() })), }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/blocks/route.ts`

#### `POST /api/v1/peer-support/blocks`

Create block.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 20 requests/min per user (peer-support-block)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 SELF_BLOCK_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ userId: z.string() }).strict()); const blockedId = objectId(body.userId, "Peer"); if (blockedId === ctx.userId) throw new HttpError(422, "SELF_BLOCK_NOT_ALLOWED", "You cannot block yourself."); if (!(await User.exists({ _id: blockedId, status: "active" }))) throw new HttpError(404, "NOT_FOUND", "Peer not found."); await blockPeerSupportUser(ctx.userId, blockedId); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "peer_support.user_blocked", resourceType: "peer_support_block", resourceId: blockedId, requestId: ctx.requestId, }); return success({ blocked: true }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { blocked: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/blocks/route.ts`

#### `DELETE /api/v1/peer-support/blocks/{userId}`

Delete or revoke block.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `userId`
- **Rate limit:** 20 requests/min per user (peer-support-block)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { unblocked: Boolean(removed) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/blocks/[userId]/route.ts`

#### `GET /api/v1/peer-support/matches`

List matches.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 20 requests/min per user (peer-support-matches)
- **Errors:** `401 UNAUTHENTICATED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items, radiusKm: parsed.data.radiusKm, notice: "Exact locations and phone numbers are hidden. Phone numbers are shared only after the supporter accepts your request.", }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/matches/route.ts`

#### `POST /api/v1/peer-support/reports`

Create report.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 5 requests/min per user (peer-support-report)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const requestId = objectId(body.requestId, "Peer-support request"); const item = await PeerSupportRequest.findOne({ _id: requestId, $or: [{ requesterId: ctx.userId }, { supporterId: ctx.userId }], }).lean() as { requesterId: unknown; supporterId: unknown } | null; if (!item) throw new HttpError(404, "NOT_FOUND", "Peer-support connection not found."); const reportedId = String(item.requesterId) === ctx.userId ? String(item.supporterId) : String(item.requesterId); const report = await PeerSupportReport.create({ reporterId: ctx.userId, reportedId, requestId, category: body.category, details: body.details, }); await blockPeerSupportUser(ctx.userId, reportedId); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "peer_support.user_reported", resourceType: "peer_support_report", resourceId: String(report._id), requestId: ctx.requestId, metadata: { category: body.category }, }); return success({ id: String(report._id), status: "new", userBlocked: true }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(report._id), status: "new", userBlocked: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/reports/route.ts`

#### `GET /api/v1/peer-support/requests`

List requests.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `404 MATCH_NOT_AVAILABLE`, `409 PEER_SUPPORT_BUSY`, `422 SELF_MATCH_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: items.map((item) => { const requesterId = String(item.requesterId); const supporterId = String(item.supporterId); const peerId = requesterId === ctx.userId ? supporterId : requesterId; const peer = byId.get(peerId); const accepted = canRevealPeerPhone({ status: item.status, expiresAt: item.expiresAt, blocked: blocked.has(peerId), requesterConsented: activeConsents.has(requesterId), supporterConsented: active …
  ```
- **Source:** `src/app/api/v1/peer-support/requests/route.ts`

#### `POST /api/v1/peer-support/requests`

Create request.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 5 requests/min per user (peer-support-request)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 MATCH_NOT_AVAILABLE`, `409 PEER_SUPPORT_BUSY`, `422 SELF_MATCH_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  requestSchema); await requirePeerSupportConsents(ctx.userId); const supporterId = body.supporterId; if (supporterId === ctx.userId) throw new HttpError(422, "SELF_MATCH_NOT_ALLOWED", "You cannot request yourself."); await Promise.all([expirePeerSupportRequestsFor(ctx.userId), expirePeerSupportRequestsFor(supporterId)]); const now = new Date(); const point = coarseMatchPoint(body.location.lat, body.location.lng); const [profile, blocked] = await Promise.all([ PeerSupportProfile.findOne({ userId: supporterId, available: true, availableUntil: { $gt: now }, topics: body.topic, matchPoint: { $near: { $geometry: point, $maxDistance: body.radiusKm * 1000 } }, }).select("userId adultAttestedAt"), PeerSupportBlock.exists({ $or: [ { blockerId: ctx.userId, blockedId: supporterId }, { blockerId: supporterId, blockedId: ctx.userId }, ], }), ]); if (!profile || blocked || !profile.adultAttestedAt) throw new HttpError(404, "MATCH_NOT_AVAILABLE", "This peer is no longer available for that match."); const consented = await currentlyConsentedUsers([supporterId], "peer-support"); const locationConsente …
  ```
- **Success `data`:**

  ```ts
  { id: String(created._id), status: "pending", expiresAt: created.expiresAt.toISOString() }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/requests/route.ts`

#### `POST /api/v1/peer-support/requests/{requestId}/accept`

Accept (request).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `requestId`
- **Rate limit:** 20 requests/min per user (peer-support-respond)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 PEER_SUPPORT_NOT_AVAILABLE`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: requestId, status: "accepted", expiresAt: accepted.expiresAt.toISOString() }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/requests/[requestId]/accept/route.ts`

#### `POST /api/v1/peer-support/requests/{requestId}/close`

Close (request).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `requestId`
- **Rate limit:** 20 requests/min per user (peer-support-close)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: requestId, status: "closed" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/requests/[requestId]/close/route.ts`

#### `POST /api/v1/peer-support/requests/{requestId}/decline`

Decline (request).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `requestId`
- **Rate limit:** 20 requests/min per user (peer-support-respond)
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: requestId, status: "declined" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/peer-support/requests/[requestId]/decline/route.ts`

#### `GET /api/v1/privacy/consents`

Current state per consent type plus the full append-only history.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Source:** `src/app/api/v1/privacy/consents/route.ts`

#### `POST /api/v1/privacy/consents`

Current state per consent type plus the full append-only history.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/privacy/consents/route.ts`

#### `GET /api/v1/privacy/requests`

List requests.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `422 INVALID_CURSOR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(PrivacyRequest, { userId: ctx.userId }, request, "type state reviewNote readyUntil completedAt createdAt", dto), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/privacy/requests/route.ts`

#### `POST /api/v1/privacy/requests`

Export requests are ready immediately (the file is generated on download and expires in 7 days). Deletion requests go to staff review for retention and legal checks before anything is erased.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/privacy/requests/route.ts`

#### `POST /api/v1/privacy/requests/{requestId}/cancel`

Cancel (request).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `requestId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: String(updated._id), state: "cancelled" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/privacy/requests/[requestId]/cancel/route.ts`

#### `POST /api/v1/privacy/requests/{requestId}/download`

POST (not GET) so the password can be re-checked and the response is never cached or logged as a URL.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `requestId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `410 EXPORT_EXPIRED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/privacy/requests/[requestId]/download/route.ts`

#### `GET /api/v1/profile`

List profile.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `404 ACCOUNT_NOT_FOUND`
- **Success `data`:**

  ```ts
  dto(user), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/profile/route.ts`

#### `PATCH /api/v1/profile`

Update profile.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 ACCOUNT_NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ displayName: z.string().trim().min(2).max(100) }).strict()); const user = await User.findByIdAndUpdate(ctx.userId, { $set: { displayName } }, { new: true }).select("displayName phone email vipActive createdAt +avatarFileId avatarUpdatedAt"); if (!user) throw new HttpError(404, "ACCOUNT_NOT_FOUND", "The account could not be found."); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "user.profile.updated", resourceType: "user", resourceId: ctx.userId, requestId: ctx.requestId, metadata: { fields: ["displayName"] } }); return success(dto(user), ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  dto(user), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/profile/route.ts`

#### `GET /api/v1/profile/avatar`

List avatar.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `400 INVALID_UPLOAD`, `401 UNAUTHENTICATED`, `404 ACCOUNT_NOT_FOUND`, `404 PROFILE_PHOTO_NOT_FOUND`, `422 IMAGE_REQUIRED`, `429 RATE_LIMITED`, `503 PROFILE_PHOTO_CLEANUP_FAILED`
- **Source:** `src/app/api/v1/profile/avatar/route.ts`

#### `POST /api/v1/profile/avatar`

Create avatar.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 5 requests/min per user (profile-photo-upload)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `400 INVALID_UPLOAD`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 ACCOUNT_NOT_FOUND`, `404 PROFILE_PHOTO_NOT_FOUND`, `422 IMAGE_REQUIRED`, `429 RATE_LIMITED`, `503 PROFILE_PHOTO_CLEANUP_FAILED`
- **Success `data`:**

  ```ts
  { avatarUrl: `/api/v1/profile/avatar?v=${updatedAt.getTime()}`, filename: stored.filename, contentType: stored.contentType, size: stored.size, }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/profile/avatar/route.ts`

#### `POST /api/v1/profile/email/request-verification`

Create request verification.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Sends email through the configured provider.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 EMAIL_IN_USE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 EMAIL_DELIVERY_UNAVAILABLE`, `503 EMAIL_NOT_CONFIGURED`
- **Success `data`:**

  ```ts
  { requested: true, expiresInSeconds: 600 });
  ```
- **Source:** `src/app/api/v1/profile/email/request-verification/route.ts`

#### `POST /api/v1/profile/email/verify`

Verify (email).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `400 OTP_INVALID`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 ACCOUNT_NOT_FOUND`, `409 EMAIL_IN_USE`, `409 OTP_ALREADY_USED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { verified: true, email: user.email });
  ```
- **Source:** `src/app/api/v1/profile/email/verify/route.ts`

#### `GET /api/v1/profile/emergency-details`

Optional, minimised emergency details. Stored encrypted; shared with an organization only per request and only with consent.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `500 DETAILS_UNREADABLE`
- **Source:** `src/app/api/v1/profile/emergency-details/route.ts`

#### `PUT /api/v1/profile/emergency-details`

Set emergency detail.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `500 DETAILS_UNREADABLE`
- **Request body (Zod):**

  ```ts
  schema); if (shareWithOrganizations && !(await hasConsent(ctx.userId, "medical-details-sharing"))) { throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to medical-details-sharing before allowing organizations to see these details."); } await EmergencyDetail.updateOne({ userId: ctx.userId }, { $set: { payloadEncrypted: encryptSecret(JSON.stringify(details)), shareWithOrganizations } }, { upsert: true }); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: "profile.emergency_details.updated", resourceType: "emergency-detail", resourceId: ctx.userId, requestId: ctx.requestId }); return success({ saved: true }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { saved: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/profile/emergency-details/route.ts`

#### `DELETE /api/v1/profile/emergency-details`

Delete or revoke emergency detail.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`, `500 DETAILS_UNREADABLE`
- **Success `data`:**

  ```ts
  { deleted: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/profile/emergency-details/route.ts`

#### `GET /api/v1/profile/entitlements`

What this account may do, and what VIP adds. Essential safety features are the same for everyone.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Source:** `src/app/api/v1/profile/entitlements/route.ts`

#### `POST /api/v1/profile/phone/request-verification`

Create request verification.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 PHONE_IN_USE`, `409 PHONE_UNCHANGED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 OTP_DELIVERY_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/) }).strict()); if (phone === ctx.user.phone) throw new HttpError(409, "PHONE_UNCHANGED", "This is already your phone number."); if (await User.exists({ phone, _id: { $ne: ctx.userId } })) { throw new HttpError(409, "PHONE_IN_USE", "This phone number cannot be used."); } const limited = await enforceRateLimit(rateLimitKey("profile-phone-verify", `${ctx.userId}:${phone}`), 3); if (!limited.success) throw new HttpError(429, "RATE_LIMITED", "Too many verification codes requested. Try again later."); await OtpChallenge.updateMany( { target: phone, userId: ctx.userId, purpose: "phone-change", consumedAt: null }, { $set: { consumedAt: new Date() } }, ); const otp = String(randomInt(100000, 999999)); const challenge = await OtpChallenge.create({ target: phone, userId: ctx.userId, otpHash: hashOtp(otp), purpose: "phone-change", expiresAt: new Date(Date.now() + 10 * 60 * 1000), }); try { await sendSmsMessage(phone, `Your HumanSafety phone change verification code is ${otp}. It expires in 10 minutes. Do not share this code.`); } catc …
  ```
- **Success `data`:**

  ```ts
  { requested: true, expiresInSeconds: 600 }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/profile/phone/request-verification/route.ts`

#### `POST /api/v1/profile/phone/verify`

Verify (phone).

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 6 requests/min per user (profile-phone-verify-code)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `400 OTP_INVALID`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 ACCOUNT_NOT_FOUND`, `409 OTP_ALREADY_USED`, `409 PHONE_IN_USE`, `409 PHONE_UNCHANGED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { updated: true, phone: user.phone }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/profile/phone/verify/route.ts`

#### `GET /api/v1/protection/activity`

Read the signed-in owner's unexpired Protection Mode activity for the private website dashboard.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 60 requests/min per user (protection-activity-read)
- **Errors:** `401 UNAUTHENTICATED`, `409 DEVICE_SESSION_REQUIRED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { activity: activity ? { mode: activity.mode, speedKmh: activity.speedKmh, location: activity.location?.lat != null && activity.location.lng != null ? { lat: activity.location.lat, lng: activity.location.lng, accuracy: activity.location.accuracy ?? null, capturedAt: activity.location.capturedAt?.toISOString() ?? null } : null, updatedAt: activity.updatedAt.toISOString(), expiresAt: activity.expiresAt.toISOString(), } …
  ```
- **Source:** `src/app/api/v1/protection/activity/route.ts`

#### `PUT /api/v1/protection/activity`

Update this app device's Protection Mode activity; the record expires 90 seconds after its latest update.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 30 requests/min per user (protection-activity)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 DEVICE_SESSION_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  updateSchema); await connectDb(); await ProtectionActivity.findOneAndUpdate( { userId: ctx.userId, deviceId: ctx.deviceId }, { $set: { mode: body.mode, speedKmh: body.speedKmh ?? null, expiresAt: new Date(Date.now() + 90_000), ...(body.location ? { location: { lat: body.location.lat, lng: body.location.lng, ...(body.location.accuracy !== undefined ? { accuracy: body.location.accuracy } : {}), capturedAt: body.location.capturedAt ? new Date(body.location.capturedAt) : new Date(), }, } : {}), }, }, { upsert: true, new: true, runValidators: true }, ); return success({ synced: true }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { synced: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/protection/activity/route.ts`

#### `DELETE /api/v1/protection/activity`

Clear this app device's Protection Mode activity when the mode is turned off.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 30 requests/min per user (protection-activity)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 DEVICE_SESSION_REQUIRED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { cleared: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/protection/activity/route.ts`

#### `GET /api/v1/sos-preferences`

The person's SOS settings: countdowns, hardware/crash/fall detection, and the organizations pre-approved for automatic SOS sharing.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 VIP_REQUIRED`, `409 TOO_MANY_ORGANIZATIONS`, `422 NO_ORGANIZATIONS`, `422 ORGANIZATION_NOT_ALLOWED`, `429 RATE_LIMITED`, `503 VOICE_PROVIDER_UNAVAILABLE`
- **Source:** `src/app/api/v1/sos-preferences/route.ts`

#### `PUT /api/v1/sos-preferences`

Set sos preference.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 30 requests/min per user (sos-preferences)
- **Errors:** `401 UNAUTHENTICATED`, `403 CONSENT_REQUIRED`, `403 ORIGIN_NOT_ALLOWED`, `403 VIP_REQUIRED`, `404 NOT_FOUND`, `409 TOO_MANY_ORGANIZATIONS`, `422 NO_ORGANIZATIONS`, `422 ORGANIZATION_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 VOICE_PROVIDER_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  schema); const ent = entitlementsFor(ctx.user); const current = await SosPreference.findOne({ userId: ctx.userId }).lean() as any; if ((body.crashDetectionEnabled || body.fallDetectionEnabled) && !(await hasConsent(ctx.userId, "device-events"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to device-events before turning on crash or fall detection."); if (body.autoShareEnabled && !(await hasConsent(ctx.userId, "organization-auto-share"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record consent to organization-auto-share before turning on automatic SOS sharing."); if (body.voiceAlertsEnabled) { if (!(await hasConsent(ctx.userId, "voice-emergency-calls"))) throw new HttpError(403, "CONSENT_REQUIRED", "Record voice emergency-call consent before enabling voice alerts."); if (!voiceCallsConfigured()) throw new HttpError(503, "VOICE_PROVIDER_UNAVAILABLE", "Automated voice alerts are not configured."); } if (body.customMessage && !ent.customSosMessage) throw new HttpError(403, "VIP_REQUIRED", "A custom SOS message is a VIP feature."); const update: Record<string, unknow …
  ```
- **Success `data`:**

  ```ts
  await view(ctx.userId, ctx.user.vipActive), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/sos-preferences/route.ts`

#### `GET /api/v1/support/tickets`

List tickets.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `422 INVALID_CURSOR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(SupportTicket, { requesterId: ctx.userId }, request, "category subject status priority createdAt", (x: any) => ({ id: String(x._id), category: x.category, subject: x.subject, status: x.status, createdAt: isoOrNull(x.createdAt) })), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/support/tickets/route.ts`

#### `POST /api/v1/support/tickets`

Create ticket.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 5 requests/min per user (support-create)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const ticket = await SupportTicket.create({ requesterId: ctx.userId, category: body.category, subject: body.subject, status: "open", priority: "normal" }); if (body.message) await SupportMessage.create({ ticketId: ticket._id, authorType: "user", authorId: ctx.userId, visibility: "public", body: body.message }); return success({ id: String(ticket._id), status: "open" }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(ticket._id), status: "open" }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/support/tickets/route.ts`

#### `GET /api/v1/support/tickets/{ticketId}`

Ticket and its customer-visible messages. Internal staff notes are never returned.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `ticketId`
- **Errors:** `401 UNAUTHENTICATED`, `404 NOT_FOUND`
- **Source:** `src/app/api/v1/support/tickets/[ticketId]/route.ts`

#### `POST /api/v1/support/tickets/{ticketId}/messages`

Customer reply. A resolved ticket reopens; a closed ticket needs a new ticket.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `ticketId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/support/tickets/[ticketId]/messages/route.ts`

#### `GET /api/v1/trusted-contacts`

List trusted contacts.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Pagination:** Keyset: `limit` (1-100, default 25) and `cursor`; response includes `nextCursor`.
- **Errors:** `401 UNAUTHENTICATED`, `409 CONTACT_EMAIL_EXISTS`, `409 CONTACT_EXISTS`, `409 TOO_MANY_CONTACTS`, `422 INVALID_CURSOR`, `422 SELF_CONTACT_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await paginate(TrustedContact, { ownerId: ctx.userId, state: { $ne: "removed" } }, request, "name relationship state consent voiceConsent contactUserId emailConsent emailVerifiedAt +contactEmailEncrypted", (x: any) => ({ id: String(x._id), name: x.name, relationship: x.relationship, state: x.state, consent: x.consent, voiceConsent: Boolean(x.voiceConsent), registeredUser: Boolean(x.contactUserId), contactUserId: x.co …
  ```
- **Source:** `src/app/api/v1/trusted-contacts/route.ts`

#### `POST /api/v1/trusted-contacts`

Adds a person you trust. They are invited and only become active after they consent. An already-registered person accepts in the app (in-app notice); an unregistered number gets an SMS invite when SMS is configured.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 CONTACT_EMAIL_EXISTS`, `409 CONTACT_EXISTS`, `409 TOO_MANY_CONTACTS`, `422 SELF_CONTACT_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/trusted-contacts/route.ts`

#### `PATCH /api/v1/trusted-contacts/{contactId}`

Update trusted contact.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 CONTACT_EMAIL_EXISTS`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ name: z.string().trim().min(2).max(100).optional(), relationship: z.string().trim().max(100).optional(), email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).nullable().optional(), })); const id = objectId((await params).contactId, "Contact"); const item = await TrustedContact.findOne({ _id: id, ownerId: ctx.userId, state: { $ne: "removed" } }) .select("+contactEmailHash +contactEmailEncrypted").lean() as { _id: unknown; name: string; relationship: string; contactEmailHash?: string; contactEmailEncrypted?: string; emailConsent?: boolean; emailVerifiedAt?: Date | null; } | null; if (!item) throw new HttpError(404, "NOT_FOUND", "Trusted contact not found."); const set: Record<string, unknown> = {}; const unset: Record<string, ""> = {}; if (body.name !== undefined) set.name = body.name; if (body.relationship !== undefined) set.relationship = body.relationship; const emailChanged = Object.hasOwn(body, "email") && (body.email === null ? Boolean(item.contactEmailEncrypted) : Boolean(body.email && createHash("sha256").update(body.email).digest("hex" …
  ```
- **Success `data`:**

  ```ts
  { id: String(item._id), name: body.name ?? item.name, relationship: body.relationship ?? item.relationship, email: emailChanged ? body.email : item.contactEmailEncrypted ? decryptSecret(item.contactEmailEncrypted) : null, emailConsent: emailChanged ? false : Boolean(item.emailConsent), emailDelivery: emailChanged && body.email ? "queued" : emailChanged ? "cleared" : "unchanged", }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/route.ts`

#### `DELETE /api/v1/trusted-contacts/{contactId}`

Ends the relationship and consent immediately; the contact is excluded from future alerts and location shares.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 CONTACT_EMAIL_EXISTS`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/route.ts`

#### `POST /api/v1/trusted-contacts/{contactId}/accept`

The invited person gives explicit consent to receive this person's safety alerts.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/accept/route.ts`

#### `POST /api/v1/trusted-contacts/{contactId}/activate`

For a contact without the app: the owner confirms they have the person's consent. This is recorded and audited.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/activate/route.ts`

#### `POST /api/v1/trusted-contacts/{contactId}/decline`

The invited person declines.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/decline/route.ts`

#### `POST /api/v1/trusted-contacts/{contactId}/email-invitation`

Create email invitation.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 5 requests/min per user (contact-email-invitation)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 EMAIL_REQUIRED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: String(contact._id), delivery: "queued", expiresAt: invitation.expiresAt }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/email-invitation/route.ts`

#### `POST /api/v1/trusted-contacts/{contactId}/leave`

An active trusted contact withdraws their consent and stops receiving alerts and location shares.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/leave/route.ts`

#### `PATCH /api/v1/trusted-contacts/{contactId}/voice-consent`

Update voice consent.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Path parameters:** `contactId`
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ voiceConsent: z.boolean() })); const contactId = objectId((await params).contactId, "Trusted contact"); const contact = await TrustedContact.findOneAndUpdate( { _id: contactId, contactUserId: ctx.userId, state: "active", consent: true }, { $set: { voiceConsent: body.voiceConsent } }, { new: true }, ).select("_id voiceConsent"); if (!contact) throw new HttpError(404, "NOT_FOUND", "Active trusted-contact relationship not found."); if (!body.voiceConsent) await cancelPendingVoiceCallsForContact(String(contact._id)); await AuditLog.create({ actorId: ctx.userId, actorType: "user", action: body.voiceConsent ? "trusted_contact.voice_consent_granted" : "trusted_contact.voice_consent_withdrawn", resourceType: "trusted_contact", resourceId: String(contact._id), requestId: ctx.requestId, }); return success({ id: String(contact._id), voiceConsent: Boolean(contact.voiceConsent) }, ctx.requestId);
  ```
- **Success `data`:**

  ```ts
  { id: String(contact._id), voiceConsent: Boolean(contact.voiceConsent) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/trusted-contacts/[contactId]/voice-consent/route.ts`

#### `GET /api/v1/trusted-contacts/incoming`

People who added you as their trusted contact. `?state=invited` lists requests waiting for your answer.

- **Client:** Mobile client: user / family
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `422 INVALID_FILTER`
- **Source:** `src/app/api/v1/trusted-contacts/incoming/route.ts`

### HumanSafety Mobile App: Organization Staff

#### `PUT /api/v1/org/{organizationId}/availability`

Organization-level availability and capacity. This is information for requesters, not a promise to respond.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/org/[organizationId]/availability/route.ts`

#### `GET /api/v1/org/{organizationId}/cases`

Case queue for the organization (hospital requests, ambulance assignments, police/help-desk alerts). Minimal fields only.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`
- **Errors:** `401 UNAUTHENTICATED`, `422 INVALID_FILTER`
- **Source:** `src/app/api/v1/org/[organizationId]/cases/route.ts`

#### `GET /api/v1/org/{organizationId}/cases/{caseId}`

Get one case.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`, `caseId`
- **Errors:** `401 UNAUTHENTICATED`, `403 ORGANIZATION_NOT_ACTIVE`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  await caseDetailDto(ctx, doc), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/org/[organizationId]/cases/[caseId]/route.ts`

#### `POST /api/v1/org/{organizationId}/cases/{caseId}/actions/{action}`

acknowledge | accept | decline | start | complete | release. Every transition re-checks role, assignment and current state atomically.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`, `caseId`, `action`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/org/[organizationId]/cases/[caseId]/actions/[action]/route.ts`

#### `POST /api/v1/org/{organizationId}/cases/{caseId}/updates`

Operational notes (internal by default) and ETA updates (always visible to the requester). Only the assignee or an org admin may post.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`, `caseId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 NOT_ASSIGNED`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVALID_STATE`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/org/[organizationId]/cases/[caseId]/updates/route.ts`

#### `POST /api/v1/org/{organizationId}/me/location`

Ambulance unit position. Only while the operator has chosen to be available or busy, and only the latest point is kept. It is shown to a requester solely while that operator is working that requester's accepted case.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 OFFLINE`, `422 INVALID_TIMESTAMP`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/org/[organizationId]/me/location/route.ts`

#### `PUT /api/v1/org/{organizationId}/me/status`

Going offline also clears the stored location so a stale position is never shown.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/org/[organizationId]/me/status/route.ts`

#### `GET /api/v1/org/{organizationId}/members`

List members.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member; organization admin
- **Path parameters:** `organizationId`
- **Errors:** `401 UNAUTHENTICATED`, `403 ORGANIZATION_NOT_ACTIVE`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { items: members.map((m) => ({ id: String(m._id), name: names.get(String(m.userId)) ?? "Unknown", role: m.role, status: m.status, availability: m.availability, lastLocationAt: m.lastLocation?.capturedAt?.toISOString?.() ?? null })) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/org/[organizationId]/members/route.ts`

#### `GET /api/v1/org/{organizationId}/profile`

List profile.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`
- **Errors:** `401 UNAUTHENTICATED`, `403 ORGANIZATION_NOT_ACTIVE`, `404 NOT_FOUND`
- **Success `data`:**

  ```ts
  { ...orgPublicDto(ctx.org), capacity: ctx.org.capacity ?? {}, serviceRadiusKm: ctx.org.serviceRadiusKm ?? null, hasLocation: Boolean(ctx.org.geo?.coordinates?.length), myRole: ctx.member.role }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/org/[organizationId]/profile/route.ts`

#### `PATCH /api/v1/org/{organizationId}/profile`

Service profile. Only organization admins may edit it; a location change is audited because it affects who can find the organization.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** Organization member
- **Path parameters:** `organizationId`
- **Rate limit:** 120 writes/min per user (default)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/org/[organizationId]/profile/route.ts`

#### `GET /api/v1/org/applications`

List applications.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `409 APPLICATION_ALREADY_APPROVED`, `409 APPLICATION_LIMIT_REACHED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: applications.map((application) => ({ id: String(application._id), organizationName: application.organizationName, category: application.category, contactName: application.contactName ?? "", contactEmail: application.contactEmail ?? "", contactPhone: application.contactPhone ?? "", address: application.address ?? "", services: application.services ?? [], state: application.state, reviewReason: application.rev …
  ```
- **Source:** `src/app/api/v1/org/applications/route.ts`

#### `POST /api/v1/org/applications`

Create application.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** User
- **Rate limit:** 6 requests/min per user (organization-application)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 APPLICATION_ALREADY_APPROVED`, `409 APPLICATION_LIMIT_REACHED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  schema); const approvedApplication = await OrganizationApplication.exists({ ...applicationFilter(ctx.userId, ctx.user.phone), state: "approved", }); if (approvedApplication) { throw new HttpError(409, "APPLICATION_ALREADY_APPROVED", "Your organization application is already approved. Open its organization workspace instead."); } const legacyActiveCount = await OrganizationApplication.countDocuments({ applicantId: null, contactPhone: { $regex: contactPhonePattern(ctx.user.phone) }, state: { $in: ACTIVE_STATES }, }); if (legacyActiveCount >= 1) { throw new HttpError(409, "APPLICATION_LIMIT_REACHED", "You can have only one active organization application at a time."); } const accountApplicationLimit = 1 - legacyActiveCount; const reservation = await User.updateOne( { _id: ctx.userId, $or: [ { activeOrganizationApplicationCount: { $lt: accountApplicationLimit } }, { activeOrganizationApplicationCount: { $exists: false } }, ], }, { $inc: { activeOrganizationApplicationCount: 1 } }, ); if (reservation.modifiedCount !== 1) { throw new HttpError(409, "APPLICATION_LIMIT_REACHED", "You can hav …
  ```
- **Success `data`:**

  ```ts
  { id: String(application._id), organizationName: application.organizationName, state: application.state, createdAt: application.createdAt.toISOString(), updatedAt: application.updatedAt.toISOString(), }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/org/applications/route.ts`

#### `POST /api/v1/org/applications/{applicationId}/link`

Create link.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** User
- **Path parameters:** `applicationId`
- **Rate limit:** 5 requests/min per user (organization-application-link)
- **Errors:** `401 UNAUTHENTICATED`, `403 ORGANIZATION_ACCESS_INACTIVE`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 ORGANIZATION_NOT_READY`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { organizationId: String(organization._id), linked: true }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/org/applications/[applicationId]/link/route.ts`

#### `GET /api/v1/org/memberships`

Organizations this person operates for. The client uses this to decide which operational mode to show.

- **Client:** Organization clients: hospital, ambulance, police / help desk
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/org/memberships/route.ts`

### Public Website

#### `POST /api/v1/auth/web-session`

Sign in to the private website and set an HttpOnly user session cookie.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`
- **Request body (Zod):**

  ```ts
  schema); const user = await authenticateUser(request, credentials); await createSession(String(user._id), "user", USER_COOKIE); return success({ user: { id: String(user._id), displayName: user.displayName, phone: user.phone } });
  ```
- **Success `data`:**

  ```ts
  { user: { id: String(user._id), displayName: user.displayName, phone: user.phone } });
  ```
- **Source:** `src/app/api/v1/auth/web-session/route.ts`

#### `GET /api/v1/billing/plans`

List plans.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `503 PLANS_UNAVAILABLE`
- **Success `data`:**

  ```ts
  { items: [ { id: "free", name: "Free", amountPaise: 0, currency: "INR", billingInterval: "not-applicable", benefits: ["Essential safety tools as published"], available: true }, ...plans.map((plan) => ({ id: plan._id, name: plan.name, amountPaise: plan.amountPaise, currency: plan.currency, billingInterval: plan.billingInterval, benefits: plan.benefits, available: plan.billingInterval === "one-time" || Boolean(plan.raz …
  ```
- **Source:** `src/app/api/v1/billing/plans/route.ts`

#### `GET /api/v1/health/live`

List live.

- **Client:** Public website
- **Auth:** Public
- **Success `data`:**

  ```ts
  { status: "live" });
  ```
- **Source:** `src/app/api/v1/health/live/route.ts`

#### `GET /api/v1/health/ready`

Readiness for load balancers and deploy smoke tests. Anyone gets a coarse answer (ready / not ready and which check failed). A caller that sends `Authorization: Bearer $CRON_SECRET` also gets the cause and the fix (missing variable NAMES, the database failure class such as "Atlas Network Access blocks Vercel", index status, stale scheduled jobs). Values are never returned.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `429 RATE_LIMITED`, `503 NOT_READY`
- **Source:** `src/app/api/v1/health/ready/route.ts`

#### `GET /api/v1/public/app-release`

List app release.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `503 APP_RELEASE_UNAVAILABLE`
- **Success `data`:**

  ```ts
  { available: false }); response.headers.set("Cache-Control", "no-store"); return response;
  ```
- **Source:** `src/app/api/v1/public/app-release/route.ts`

#### `GET /api/v1/public/config`

List config.

- **Client:** Public website
- **Auth:** Public
- **Success `data`:**

  ```ts
  {appName:"HumanSafety",country:"India",currency:"INR",timezone:"Asia/Kolkata",mobileAppStatus:"not-published",emergencyDisclaimer:"HumanSafety is not an emergency dispatch service."})
  ```
- **Source:** `src/app/api/v1/public/config/route.ts`

#### `POST /api/v1/public/contact`

Create contact.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ name: z.string().trim().min(2).max(100), emailOrPhone: z.string().trim().min(5).max(200), subject: z.string().trim().min(2).max(150), message: z.string().trim().min(10).max(5000), consent: z.literal(true), })
  ```
- **Success `data`:**

  ```ts
  { id: record.id, status: "received" }, undefined);
  ```
- **Source:** `src/app/api/v1/public/contact/route.ts`

#### `GET /api/v1/public/emergency-directory`

List emergency directory.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `422 LOCATION_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items, disclaimer: `${DISCLAIMER} Listings are admin-verified directory entries, not a live dispatch or availability guarantee.`, source: "HumanSafety admin-verified organization records", }); response.headers.set("Cache-Control", "public, max-age=60, stale-while-revalidate=120"); return response;
  ```
- **Source:** `src/app/api/v1/public/emergency-directory/route.ts`

#### `POST /api/v1/public/emergency-directory/reports`

Create report.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.union([ z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i), ...base }), z.object({ external: z.object({ id: z.string().regex(/^osm:(node|way|relation)\/\d{1,15}$/), name: z.string().trim().max(120).optional(), category: z.enum(["hospital", "clinic", "police", "ambulance", "fire-station", "fuel"]), lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(), }), ...base, }), ])
  ```
- **Success `data`:**

  ```ts
  { id: String(report._id), status: report.status });
  ```
- **Source:** `src/app/api/v1/public/emergency-directory/reports/route.ts`

#### `GET /api/v1/public/emergency-places`

Public, no-login nearby hospitals, clinics, police, ambulance, fire stations and petrol pumps from OpenStreetMap (Overpass). External data, never HumanSafety-verified.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 PLACES_SOURCE_UNAVAILABLE`
- **Source:** `src/app/api/v1/public/emergency-places/route.ts`

#### `GET /api/v1/public/emergency/{token}`

Read-only, short-lived bearer link for one emergency. It exposes no phone numbers, free-text notes, or trusted-contact data.

- **Client:** Public website
- **Auth:** Public
- **Path parameters:** `token`
- **Errors:** `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/public/emergency/[token]/route.ts`

#### `GET /api/v1/public/faq`

List faq.

- **Client:** Public website
- **Auth:** Public
- **Success `data`:**

  ```ts
  {items:[{question:"Does HumanSafety dispatch emergency services?",answer:"No. Use local emergency calling options."},{question:"Does SOS mean help is on the way?",answer:"No. Delivery states show only verifiable notification progress."}]})
  ```
- **Source:** `src/app/api/v1/public/faq/route.ts`

#### `GET /api/v1/public/geocode`

Manual location search (OpenStreetMap Nominatim) so people can look up places without sharing their GPS. Submit-only, cached, globally throttled.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 GEOCODE_UNAVAILABLE`
- **Source:** `src/app/api/v1/public/geocode/route.ts`

#### `GET /api/v1/public/maintenance`

List maintenance.

- **Client:** Public website
- **Auth:** Public
- **Success `data`:**

  ```ts
  { enabled: typeof enabled === "boolean" ? enabled : enabledDef.defaultValue, message: typeof message === "string" && message.length <= messageDef.maxLength ? message : messageDef.defaultValue, });
  ```
- **Source:** `src/app/api/v1/public/maintenance/route.ts`

#### `POST /api/v1/public/organization-applications`

Create organization application.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `403 ACCOUNT_INACTIVE`, `403 APPLICATION_AUTH_FAILED`, `403 ORIGIN_NOT_ALLOWED`, `403 PROOF_INVALID`, `409 APPLICATION_ALREADY_APPROVED`, `409 APPLICATION_LIMIT_REACHED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ organizationName: z.string().trim().min(2).max(200), category: z.enum(["hospital-clinic", "ambulance", "police-help-desk", "petrol-support", "other"]), contactName: z.string().trim().min(2).max(100), contactEmail: z.string().trim().email().max(200), contactPhone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, e.g. +919876543210."), password: z.string().min(8).max(128), proof: z.string().min(20).max(200), address: z.string().trim().min(5).max(500), services: z.array(z.string().trim().min(2).max(100)).max(20).default([]), declaration: z.literal(true), }).strict()
  ```
- **Success `data`:**

  ```ts
  { id: record.id, state: "pending", statusToken }); response.headers.set("Cache-Control", "no-store"); return response;
  ```
- **Source:** `src/app/api/v1/public/organization-applications/route.ts`

#### `POST /api/v1/public/organization-applications/{applicationId}/documents`

Create document.

- **Client:** Public website
- **Auth:** Public
- **Path parameters:** `applicationId`
- **Rate limit:** 5 requests/min (organization-application-documents)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `400 INVALID_UPLOAD`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 ATTACHMENT_LIMIT_OR_CLOSED`, `422 ATTACHMENT_REQUIRED`, `429 RATE_LIMITED`, `503 ATTACHMENT_CLEANUP_FAILED`
- **Success `data`:**

  ```ts
  { id: attachmentId, filename: stored.filename, contentType: stored.contentType, size: stored.size, scanStatus: "clean" });
  ```
- **Source:** `src/app/api/v1/public/organization-applications/[applicationId]/documents/route.ts`

#### `POST /api/v1/public/organization-applications/status`

Anonymous status check. The reference and one-time code authorize status and submitted-detail access; the code itself is never returned.

- **Client:** Public website
- **Auth:** Public
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/public/organization-applications/status/route.ts`

#### `GET /api/v1/public/organization-categories`

List organization categories.

- **Client:** Public website
- **Auth:** Public
- **Success `data`:**

  ```ts
  {items:[{id:"hospital-clinic",name:"Hospital or clinic"},{id:"ambulance",name:"Ambulance provider"},{id:"police-help-desk",name:"Police or help desk"},{id:"petrol-support",name:"Petrol or support point"},{id:"other",name:"Other approved organization"}]})
  ```
- **Source:** `src/app/api/v1/public/organization-categories/route.ts`

#### `GET /api/v1/public/pricing`

List pricing.

- **Client:** Public website
- **Auth:** Public
- **Success `data`:**

  ```ts
  { free: { enabled: true }, vip: plan ? { enabled: true, ...plan } : { enabled: false } });
  ```
- **Source:** `src/app/api/v1/public/pricing/route.ts`

#### `GET /api/v1/public/trusted-contact-invite/{token}`

Get one trusted contact invite.

- **Client:** Public website
- **Auth:** Public
- **Path parameters:** `token`
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { recipientName: invite.name, invitedBy: owner.displayName ?? "A HumanSafety user", relationship: invite.relationship, state: invite.state, expiresAt: invite.emailInviteExpiresAt?.toISOString(), }); return protect(response);
  ```
- **Source:** `src/app/api/v1/public/trusted-contact-invite/[token]/route.ts`

#### `POST /api/v1/public/trusted-contact-invite/{token}`

Create trusted contact invite.

- **Client:** Public website
- **Auth:** Public
- **Path parameters:** `token`
- **Side effects:** Writes an audit-log entry.
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ response: z.enum(["accepted", "declined"]) })); const { token } = await params; const { invite, tokenHash } = await findInvite(request, token); const accepted = body.response === "accepted"; const updated = await TrustedContact.findOneAndUpdate( { _id: invite._id, emailInviteTokenHash: tokenHash, emailInviteExpiresAt: { $gt: new Date() }, state: { $in: ["invited", "active"] } }, { $set: accepted ? { state: "active", consent: true, emailConsent: true, emailVerifiedAt: new Date() } : { state: "declined", consent: false, emailConsent: false }, $unset: { emailInviteTokenHash: "", emailInviteExpiresAt: "" }, }, { new: true }, ); if (!updated) throw new HttpError(404, "NOT_FOUND", "This invitation link is invalid, expired, or has already been answered."); await AuditLog.create({ actorType: "system", action: accepted ? "trusted_contact.email_invitation_accepted" : "trusted_contact.email_invitation_declined", resourceType: "trusted_contact", resourceId: String(invite._id), }); const response = success({ response: body.response, accepted }); return protect(response);
  ```
- **Success `data`:**

  ```ts
  { response: body.response, accepted }); return protect(response);
  ```
- **Source:** `src/app/api/v1/public/trusted-contact-invite/[token]/route.ts`

### Admin Console

The Admin Console resource engine is documented in section 6.1; its list of resources and actions follows the endpoint reference.

#### `GET /api/v1/admin/attachments/{attachmentId}`

Get one attachment.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `attachmentId`
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `429 RATE_LIMITED`
- **Source:** `src/app/api/v1/admin/attachments/[attachmentId]/route.ts`

#### `GET /api/v1/admin/notifications/announcements`

List announcements.

- **Client:** Admin Console
- **Auth:** Staff; permission notifications.read, permission notifications.write
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `409 EMPTY_AUDIENCE`, `422 AUDIENCE_TOO_LARGE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 ANNOUNCEMENT_PARTIAL`, `503 AUDIT_LOG_UNAVAILABLE`
- **Success `data`:**

  ```ts
  { items: items.map((item) => ({ id: String(item._id), audience: item.audience, title: item.title, recipientCount: item.recipientCount, status: item.status, createdAt: item.createdAt, completedAt: item.completedAt ?? null, })) });
  ```
- **Source:** `src/app/api/v1/admin/notifications/announcements/route.ts`

#### `POST /api/v1/admin/notifications/announcements`

Create announcement.

- **Client:** Admin Console
- **Auth:** Staff; permission notifications.read, permission notifications.write
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `409 EMPTY_AUDIENCE`, `422 AUDIENCE_TOO_LARGE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 ANNOUNCEMENT_PARTIAL`, `503 AUDIT_LOG_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  z.object({ audience: z.enum(["all-users", "organization-members", "staff"]), title: z.string().trim().min(3).max(120), body: z.string().trim().min(5).max(500), })
  ```
- **Success `data`:**

  ```ts
  { id: String(announcement._id), audience: parsed.data.audience, recipientCount: recipientIds.length, status: "sent" });
  ```
- **Source:** `src/app/api/v1/admin/notifications/announcements/route.ts`

#### `GET /api/v1/admin/notifications/inbox`

List inbox.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`
- **Success `data`:**

  ```ts
  { items: items.map((item) => ({ id: String(item._id), title: item.title, body: item.body, read: Boolean(item.readAt), createdAt: item.createdAt, })) });
  ```
- **Source:** `src/app/api/v1/admin/notifications/inbox/route.ts`

#### `PATCH /api/v1/admin/notifications/inbox`

Update inbox.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Rate limit:** 60 writes/min per staff member
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: body.id, read: true });
  ```
- **Source:** `src/app/api/v1/admin/notifications/inbox/route.ts`

#### `GET /api/v1/admin/profile`

List profile.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Errors:** `401 REAUTHENTICATION_FAILED`, `401 UNAUTHENTICATED`, `403 ACCOUNT_UNAVAILABLE`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: String(staff._id), name: staff.name, email: staff.email, role: staff.role, status: staff.status, mfaEnabled: Boolean(staff.mfaEnabled), mfaRequired: Boolean(staff.mfaRequired), activeSessions, createdAt: staff.createdAt, updatedAt: staff.updatedAt, });
  ```
- **Source:** `src/app/api/v1/admin/profile/route.ts`

#### `PATCH /api/v1/admin/profile`

Update profile.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Rate limit:** 8 requests/min (admin-profile)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 REAUTHENTICATION_FAILED`, `401 UNAUTHENTICATED`, `403 ACCOUNT_UNAVAILABLE`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ name: z.string().trim().min(2).max(100), currentPassword: z.string().min(8).max(128), })
  ```
- **Success `data`:**

  ```ts
  { id: staff.id, name: staff.name, email: staff.email, changed });
  ```
- **Source:** `src/app/api/v1/admin/profile/route.ts`

#### `POST /api/v1/admin/profile/password`

Create password.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 REAUTHENTICATION_FAILED`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ currentPassword: z.string().min(8).max(128), newPassword: z.string().min(12).max(128), confirmPassword: z.string().min(12).max(128), }).refine((value) => value.newPassword === value.confirmPassword, { path: ["confirmPassword"], message: "New password entries do not match.", }).refine((value) => value.currentPassword !== value.newPassword, { path: ["newPassword"], message: "Choose a password different from your current password.", })
  ```
- **Success `data`:**

  ```ts
  { changed: true, otherSessionsRevoked: true });
  ```
- **Source:** `src/app/api/v1/admin/profile/password/route.ts`

#### `GET /api/v1/admin/profile/sessions`

List sessions.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { items: sessions.map((session) => ({ id: String(session._id), userAgent: session.userAgent ?? "", createdAt: session.createdAt, lastSeenAt: session.lastSeenAt ?? session.createdAt, expiresAt: session.expiresAt, current: String(session._id) === String(auth.session._id), })), });
  ```
- **Source:** `src/app/api/v1/admin/profile/sessions/route.ts`

#### `POST /api/v1/admin/profile/sessions`

Create session.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { sessionsRevoked: result.modifiedCount });
  ```
- **Source:** `src/app/api/v1/admin/profile/sessions/route.ts`

#### `DELETE /api/v1/admin/profile/sessions/{sessionId}`

Delete or revoke session.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `sessionId`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 CURRENT_SESSION`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: sessionId, revoked: true });
  ```
- **Source:** `src/app/api/v1/admin/profile/sessions/[sessionId]/route.ts`

#### `GET /api/v1/admin/resources/{resource}`

Get one resource.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `resource` (see resource list)
- **Pagination:** Offset: `page` (max 200) and `pageSize` (10, 25, 50, 100).
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`
- **Success `data`:**

  ```ts
  await listResource(def, ctx, request.nextUrl.searchParams), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/resources/[resource]/route.ts`

#### `POST /api/v1/admin/resources/{resource}`

Create resource.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `resource` (see resource list)
- **Rate limit:** 60 writes/min per staff member
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await createResource(def, ctx, await request.json().catch(() => null)), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/resources/[resource]/route.ts`

#### `GET /api/v1/admin/resources/{resource}/{id}`

Get one resource.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `resource`, `id` (see resource list)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`
- **Success `data`:**

  ```ts
  await detailResource(def, ctx, id, resolveRowActions), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/resources/[resource]/[id]/route.ts`

#### `PATCH /api/v1/admin/resources/{resource}/{id}`

Update resource.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `resource`, `id` (see resource list)
- **Rate limit:** 60 writes/min per staff member
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await updateResource(def, ctx, id, await request.json().catch(() => null)), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/resources/[resource]/[id]/route.ts`

#### `POST /api/v1/admin/resources/{resource}/{id}/actions/{action}`

Create action.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `resource`, `id`, `action` (see resource list)
- **Rate limit:** 60 writes/min per staff member
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  await executeAction(def, ctx, id, action, await request.json().catch(() => ({}))), ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/resources/[resource]/[id]/actions/[action]/route.ts`

#### `GET /api/v1/admin/resources/{resource}/export`

List export.

- **Client:** Admin Console
- **Auth:** Staff; permission per resource or action (see Admin Console resources)
- **Path parameters:** `resource` (see resource list)
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`
- **Source:** `src/app/api/v1/admin/resources/[resource]/export/route.ts`

#### `GET /api/v1/admin/settings`

List settings.

- **Client:** Admin Console
- **Auth:** Staff; permission settings.read, permission settings.write
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`
- **Success `data`:**

  ```ts
  { items }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/settings/route.ts`

#### `PUT /api/v1/admin/settings/{key}`

Set setting.

- **Client:** Admin Console
- **Auth:** Staff; permission settings.write
- **Path parameters:** `key`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { key: def.key, unchanged: true }, ctx.requestId); await SystemSetting.updateOne( { key: def.key }, { $set: { value: parsed.data.value, updatedBy: ctx.staffId }, $inc: { version: 1 }, ...(current ? { $push: { history: { $each: [{ value: current.value, version: current.version, changedBy: ctx.staffId, reason: parsed.data.reason, at: new Date() }], $slice: -20 } } } : {}), }, { upsert: true }, ); await writeAudit(ctx,  …
  ```
- **Source:** `src/app/api/v1/admin/settings/[key]/route.ts`

#### `POST /api/v1/admin/settings/{key}/revert`

Create revert.

- **Client:** Admin Console
- **Auth:** Staff; permission settings.write
- **Path parameters:** `key`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 NOTHING_TO_REVERT`, `422 REASON_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { key: def.key, value: previous.value }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/settings/[key]/revert/route.ts`

#### `GET /api/v1/admin/staff`

List staff.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.read, permission staff.write
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `409 STAFF_EXISTS`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 AUDIT_LOG_UNAVAILABLE`
- **Success `data`:**

  ```ts
  { items: items.map((item) => ({ id: String(item._id), name: item.name, email: item.email, role: item.role, permissions: item.permissions, status: item.status, mfaRequired: item.mfaRequired, mfaEnabled: item.mfaEnabled, invitationPending: Boolean(item.invitationPending), })), });
  ```
- **Source:** `src/app/api/v1/admin/staff/route.ts`

#### `POST /api/v1/admin/staff`

Invite a staff member by email with a one-time password-setup link. MFA enrollment is required at first sign-in.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.read, permission staff.write
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `409 STAFF_EXISTS`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 AUDIT_LOG_UNAVAILABLE`
- **Request body (Zod):**

  ```ts
  z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), role: z.enum(["Administrator", "Support", "Organization Reviewer", "Moderator"]), password: z.string().min(12).max(128), confirmPassword: z.string().min(12).max(128), }).refine((value) => value.password === value.confirmPassword, { path: ["confirmPassword"], message: "Password entries do not match.", })
  ```
- **Success `data`:**

  ```ts
  { id: staff.id, role: staff.role, status: staff.status, mustChangePassword: true, mfaRequired: true });
  ```
- **Source:** `src/app/api/v1/admin/staff/route.ts`

#### `GET /api/v1/admin/staff/{staffId}`

Get one staff.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.read, permission staff.write
- **Path parameters:** `staffId`
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVITATION_PENDING`, `409 LAST_ADMIN_REQUIRED`, `409 SELF_CHANGE_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: String(staff._id), name: staff.name, email: staff.email, role: staff.role, permissions: staff.permissions ?? [], status: staff.status, mfaRequired: Boolean(staff.mfaRequired), mfaEnabled: Boolean(staff.mfaEnabled), invitationPending: Boolean(staff.invitationPending), createdAt: staff.createdAt, activeSessions, isSelf: String(auth.account._id) === String(staff._id), });
  ```
- **Source:** `src/app/api/v1/admin/staff/[staffId]/route.ts`

#### `PATCH /api/v1/admin/staff/{staffId}`

Update staff.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.read, permission staff.write
- **Path parameters:** `staffId`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVITATION_PENDING`, `409 LAST_ADMIN_REQUIRED`, `409 SELF_CHANGE_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ name: z.string().trim().min(2).max(100), status: z.enum(["invited", "active", "suspended"]), reason: z.string().trim().min(5).max(500), })
  ```
- **Success `data`:**

  ```ts
  { id: staff.id, name: staff.name, status: staff.status });
  ```
- **Source:** `src/app/api/v1/admin/staff/[staffId]/route.ts`

#### `POST /api/v1/admin/staff/{staffId}/mfa`

Create mfa.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.write
- **Path parameters:** `staffId`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 ACCOUNT_UNAVAILABLE`, `409 SELF_CHANGE_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { id: staff.id, mfaRequired: staff.mfaRequired, mfaEnabled: staff.mfaEnabled, sessionsRevoked: true });
  ```
- **Source:** `src/app/api/v1/admin/staff/[staffId]/mfa/route.ts`

#### `PUT /api/v1/admin/staff/{staffId}/permissions`

Set permission.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.write
- **Path parameters:** `staffId`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 LAST_ADMIN_REQUIRED`, `409 SELF_CHANGE_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ role: z.enum(roleTemplates), permissions: z.array(z.enum(permissions)).max(permissions.length), reason: z.string().trim().min(5).max(500), })
  ```
- **Success `data`:**

  ```ts
  { id: staff.id, role: staff.role, permissions: staff.permissions, sessionsRevoked: true, });
  ```
- **Source:** `src/app/api/v1/admin/staff/[staffId]/permissions/route.ts`

#### `POST /api/v1/admin/staff/{staffId}/resend-invitation`

Resend a pending staff invitation and invalidate the previous setup link after successful delivery.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.write
- **Path parameters:** `staffId`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVITATION_NOT_PENDING`, `429 RATE_LIMITED`, `503 INVITATION_DELIVERY_FAILED`
- **Success `data`:**

  ```ts
  { invitationSent: true, invitationExpiresAt: invitation.expiresAt.toISOString() });
  ```
- **Source:** `src/app/api/v1/admin/staff/[staffId]/resend-invitation/route.ts`

#### `POST /api/v1/admin/staff/{staffId}/revoke-sessions`

Create revoke session.

- **Client:** Admin Console
- **Auth:** Staff; permission staff.write
- **Path parameters:** `staffId`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  {id:staff.id,sessionsRevoked:true})
  ```
- **Source:** `src/app/api/v1/admin/staff/[staffId]/revoke-sessions/route.ts`

#### `POST /api/v1/admin/support/tickets/{ticketId}/messages`

Create message.

- **Client:** Admin Console
- **Auth:** Staff; permission support.write
- **Path parameters:** `ticketId`
- **Rate limit:** 60 writes/min per staff member
- **Side effects:** Creates an in-app notification and, when push is configured, queues a push per device. Writes an audit-log entry.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 ORIGIN_NOT_ALLOWED`, `404 NOT_FOUND`, `409 INVALID_STATE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ body: z.string().trim().min(1).max(5000), visibility: z.enum(["public", "internal"]) })
  ```
- **Success `data`:**

  ```ts
  { id: String(message._id) }, ctx.requestId);
  ```
- **Source:** `src/app/api/v1/admin/support/tickets/[ticketId]/messages/route.ts`

#### `POST /api/v1/auth/admin/login`

Login (admin).

- **Client:** Admin Console
- **Auth:** Public
- **Errors:** `401 INVALID_CREDENTIALS`, `403 ACCOUNT_UNAVAILABLE`, `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ email: z.string().email().max(254), password: z.string().min(8).max(128), })
  ```
- **Success `data`:**

  ```ts
  { requiresPasswordChange: true, account: { id: staff._id, name: staff.name, role: staff.role } });
  ```
- **Source:** `src/app/api/v1/auth/admin/login/route.ts`

#### `POST /api/v1/auth/admin/logout`

Logout (admin).

- **Client:** Admin Console
- **Auth:** Public
- **Errors:** `403 ORIGIN_NOT_ALLOWED`
- **Success `data`:**

  ```ts
  { loggedOut: true });
  ```
- **Source:** `src/app/api/v1/auth/admin/logout/route.ts`

#### `POST /api/v1/auth/admin/mfa/verify`

Verify (mfa).

- **Client:** Admin Console
- **Auth:** User
- **Rate limit:** 6 requests/min (admin-mfa)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 MFA_CHALLENGE_EXPIRED`, `401 MFA_INVALID`, `401 UNAUTHENTICATED`, `403 MFA_NOT_CONFIGURED`, `403 ORIGIN_NOT_ALLOWED`, `403 PASSWORD_CHANGE_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { authenticated: true, account: { id: staff.id, name: staff.name, role: staff.role } });
  ```
- **Source:** `src/app/api/v1/auth/admin/mfa/verify/route.ts`

#### `POST /api/v1/auth/admin/password/first-change`

Create first change.

- **Client:** Admin Console
- **Auth:** User
- **Rate limit:** 120 writes/min per user (default)
- **Side effects:** Writes an audit-log entry.
- **Errors:** `401 PASSWORD_CHANGE_NOT_REQUIRED`, `401 REAUTHENTICATION_FAILED`, `401 UNAUTHENTICATED`, `403 ORIGIN_NOT_ALLOWED`, `409 PASSWORD_CHANGE_NOT_REQUIRED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Request body (Zod):**

  ```ts
  z.object({ currentPassword: z.string().min(12).max(128), newPassword: z.string().min(12).max(128), confirmPassword: z.string().min(12).max(128), }).refine((value) => value.newPassword === value.confirmPassword, { path: ["confirmPassword"], message: "Password entries do not match.", }).refine((value) => value.newPassword !== value.currentPassword, { path: ["newPassword"], message: "Choose a password different from the temporary password.", })
  ```
- **Success `data`:**

  ```ts
  { changed: true, signInAgain: true });
  ```
- **Source:** `src/app/api/v1/auth/admin/password/first-change/route.ts`

#### `POST /api/v1/auth/admin/password/forgot`

Forgot (password).

- **Client:** Admin Console
- **Auth:** Public
- **Side effects:** Sends email through the configured provider.
- **Errors:** `403 ORIGIN_NOT_ALLOWED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`, `503 EMAIL_NOT_CONFIGURED`
- **Success `data`:**

  ```ts
  { accepted: true, message: "If an active staff account matches that address, a reset email has been requested." });
  ```
- **Source:** `src/app/api/v1/auth/admin/password/forgot/route.ts`

#### `POST /api/v1/auth/admin/password/reset`

Reset (password).

- **Client:** Admin Console
- **Auth:** Public
- **Side effects:** Writes an audit-log entry.
- **Errors:** `400 RESET_TOKEN_INVALID`, `403 ORIGIN_NOT_ALLOWED`, `404 ACCOUNT_UNAVAILABLE`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`
- **Success `data`:**

  ```ts
  { reset: true, sessionsRevoked: true });
  ```
- **Source:** `src/app/api/v1/auth/admin/password/reset/route.ts`

#### `GET /api/v1/auth/admin/session`

List session.

- **Client:** Admin Console
- **Auth:** User
- **Errors:** `401 UNAUTHENTICATED`
- **Success `data`:**

  ```ts
  { id: staff._id, name: staff.name, email: staff.email, role: staff.role, permissions: staff.permissions ?? [], mfaEnabled: Boolean(staff.mfaEnabled), mfaRequired: Boolean(staff.mfaRequired) });
  ```
- **Source:** `src/app/api/v1/auth/admin/session/route.ts`

### Internal webhooks and scheduled jobs

#### `GET /api/v1/jobs/check-in-scheduler`

List check in scheduler.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/check-in-scheduler/route.ts`

#### `POST /api/v1/jobs/check-in-scheduler`

Create check in scheduler.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/check-in-scheduler/route.ts`

#### `GET /api/v1/jobs/expire-sessions-and-tokens`

List expire sessions and tokens.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/expire-sessions-and-tokens/route.ts`

#### `POST /api/v1/jobs/expire-sessions-and-tokens`

Create expire sessions and token.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/expire-sessions-and-tokens/route.ts`

#### `GET /api/v1/jobs/process-device-events`

List process device events.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/process-device-events/route.ts`

#### `POST /api/v1/jobs/process-device-events`

Create process device event.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/process-device-events/route.ts`

#### `GET /api/v1/jobs/process-emergency-escalations`

List process emergency escalations.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/process-emergency-escalations/route.ts`

#### `POST /api/v1/jobs/process-emergency-escalations`

Create process emergency escalation.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/process-emergency-escalations/route.ts`

#### `GET /api/v1/jobs/process-notification-outbox`

List process notification outbox.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/process-notification-outbox/route.ts`

#### `POST /api/v1/jobs/process-notification-outbox`

Create process notification outbox.

- **Client:** Internal
- **Auth:** Cron secret
- **Source:** `src/app/api/v1/jobs/process-notification-outbox/route.ts`

#### `GET /api/v1/jobs/purge-expired-data`

List purge expired data.

- **Client:** Internal
- **Auth:** Cron secret
- **Errors:** `409 JOB_ALREADY_STARTED`
- **Source:** `src/app/api/v1/jobs/purge-expired-data/route.ts`

#### `POST /api/v1/jobs/purge-expired-data`

Create purge expired data.

- **Client:** Internal
- **Auth:** Cron secret
- **Errors:** `409 JOB_ALREADY_STARTED`
- **Source:** `src/app/api/v1/jobs/purge-expired-data/route.ts`

#### `GET /api/v1/jobs/reconcile-payments`

List reconcile payments.

- **Client:** Internal
- **Auth:** Cron secret
- **Errors:** `503 PAYMENT_NOT_CONFIGURED`
- **Source:** `src/app/api/v1/jobs/reconcile-payments/route.ts`

#### `POST /api/v1/jobs/reconcile-payments`

Create reconcile payment.

- **Client:** Internal
- **Auth:** Cron secret
- **Errors:** `503 PAYMENT_NOT_CONFIGURED`
- **Source:** `src/app/api/v1/jobs/reconcile-payments/route.ts`

#### `POST /api/v1/webhooks/email/{provider}`

Create email.

- **Client:** Internal
- **Auth:** Provider signature
- **Path parameters:** `provider`
- **Side effects:** Queues SMS/email/push delivery in the notification outbox (delivered by the scheduled job).
- **Errors:** `400 VALIDATION_ERROR`, `401 WEBHOOK_SIGNATURE_INVALID`, `422 VALIDATION_ERROR`, `503 WEBHOOK_NOT_CONFIGURED`
- **Success `data`:**

  ```ts
  { received: true, matched: Boolean(delivery), state: deliveryState });
  ```
- **Source:** `src/app/api/v1/webhooks/email/[provider]/route.ts`

#### `POST /api/v1/webhooks/razorpay`

Create razorpay.

- **Client:** Internal
- **Auth:** Provider signature
- **Side effects:** Calls Razorpay.
- **Errors:** `400 VALIDATION_ERROR`, `400 WEBHOOK_SIGNATURE_INVALID`, `503 WEBHOOK_NOT_CONFIGURED`
- **Success `data`:**

  ```ts
  { deduplicated: true }); let event; try { event = await PaymentWebhookEvent.findOneAndUpdate( { providerEventId: eventId }, { $set: { providerEventId: eventId, eventType: payload.event ?? "unknown", signatureValid: true, processed: false, payloadHash: createHash("sha256").update(raw).digest("hex") } }, { upsert: true, new: true, runValidators: true }, ); } catch { return success({ deduplicated: true }); } const payme …
  ```
- **Source:** `src/app/api/v1/webhooks/razorpay/route.ts`

#### `POST /api/v1/webhooks/sms/{provider}`

Create sm.

- **Client:** Internal
- **Auth:** Provider signature
- **Path parameters:** `provider`
- **Side effects:** Queues SMS/email/push delivery in the notification outbox (delivered by the scheduled job).
- **Errors:** `401 WEBHOOK_SIGNATURE_INVALID`, `422 VALIDATION_ERROR`, `503 WEBHOOK_NOT_CONFIGURED`
- **Success `data`:**

  ```ts
  { received: true, matched: Boolean(delivery), state });
  ```
- **Source:** `src/app/api/v1/webhooks/sms/[provider]/route.ts`

#### `POST /api/v1/webhooks/voice/{provider}`

Twilio voice status callback: reconciles real call outcomes into delivery state. Signature-verified.

- **Client:** Internal
- **Auth:** Provider signature
- **Path parameters:** `provider`
- **Errors:** `401 WEBHOOK_SIGNATURE_INVALID`, `422 VALIDATION_ERROR`, `503 WEBHOOK_NOT_CONFIGURED`
- **Source:** `src/app/api/v1/webhooks/voice/[provider]/route.ts`

### 6.1 Admin Console workspaces and privacy model

The Admin Console is one application and one login with exactly four role templates: Administrator, Support, Organization Reviewer and Moderator. It is not four separate portals. The Administrator dashboard is organization-first: application review, applicant updates, verified organizations, operators and open organization requests appear before other operational metrics.

- **Administrator:** full platform administration, including people, organizations, safety operations, communication, billing, staff, audit, security, integrations and settings.
- **Support:** masked user lookup, support tickets and contact inbox. No family/trusted-contact details, exact location, emergency case content, billing or staff management by default.
- **Organization Reviewer:** organization applications, verified organizations, operators and organization requests.
  - **Moderator:** incident and peer-support reports and moderation/appeals only. No general user, family, billing, emergency or location access by default.

Families and trusted contacts are not separate Admin resources. They are shown inside the authorized Administrator User detail as membership/invitation and consent metadata. Device/session, privacy-consent and subscription sections are permission-gated. The Admin Console never shows user location coordinates or continuous location history. Emergency event views show category, state, timestamps and recipient delivery metadata—not the user-provided emergency note or location snapshot. Organization request views show requested data-scope labels and state/timing only, not user coordinates or medical detail.

One engine serves every resource: `GET /admin/resources/{resource}` (list, filters, pagination), `GET …/{id}` (detail with history), `PATCH …/{id}` (edit where allowed), `POST …/{resource}` (create where allowed), `POST …/{id}/actions/{action}` (audited state transitions) and `GET …/export` (CSV, capped at 5,000 rows, formula-safe, audited). Every action checks the staff permission, the record's current state (atomically) and requires a reason of at least 5 characters when destructive.

#### `users`: Users

- **Read:** `users.read` (Administrator, Support)
- **Filters:** `status` (active | locked | disabled | deleted)
- **Sort:** `createdAt`, `displayName`, `status`; default `createdAt` descending
- **Edit:** `users.write`
- **Export CSV:** `users.export`
- **Actions:**
  - `suspend` (`users.disable`; from `active`; reason required; destructive): Temporarily blocks sign-in and revokes every active session.
  - `disable` (`users.disable`; from `active`, `locked`; reason required; destructive): Blocks sign-in and revokes every active session.
  - `enable` (`users.disable`; from `disabled`, `locked`; reason required): Allows the person to sign in again.
  - `revoke-sessions` (`users.write`; from `active`, `locked`, `disabled`; reason required): Signs the person out of every device. The account stays active.
  - `process-deletion` (`users.delete`; from `active`, `locked`, `disabled`; reason required; destructive): Anonymises the profile and credentials and revokes sessions. Cannot be undone. Retention/legal review must be completed first.

#### `privacy-requests`: Privacy requests

- **Read:** `users.privacy.read` (Administrator)
- **Filters:** `type` (export | deletion), `state` (requested | in-review | ready | completed | rejected | cancelled)
- **Sort:** `createdAt`, `state`; default `createdAt` descending
- **Actions:**
  - `start-review` (`users.delete`; from `requested`; reason none): Marks the request as being reviewed for retention and legal holds.
  - `approve-deletion` (`users.delete`; from `requested`, `in-review`; reason required; destructive): Anonymises the account and signs the person out everywhere. Cannot be undone. Confirm retention and legal obligations first.
  - `reject` (`users.delete`; from `requested`, `in-review`; reason required; destructive): Declines the request. The reason is shown to the person.

#### `staff`: Staff accounts

- **Read:** `staff.read` (Administrator)
- **Filters:** `role` (Administrator | Support | Organization Reviewer | Moderator), `status` (invited | active | suspended)
- **Sort:** `createdAt`, `name`, `role`; default `createdAt` descending
- **Actions:**
  - `suspend` (`staff.write`; from `active`; reason required; destructive): Blocks sign-in and revokes all sessions.
  - `reactivate` (`staff.write`; from `suspended`; reason required): Allows the staff member to sign in again.
  - `revoke-sessions` (`staff.write`; reason required): Signs the staff member out everywhere.
  - `reset-mfa` (`staff.write`; reason required; destructive): Removes the authenticator and recovery codes. The person must enrol again at next sign-in. Use when a device is lost.

#### `emergencies`: Emergencies

- **Read:** `emergencies.read` (Administrator)
- **Filters:** `state` (created | active | cancelled | closed), `category` (medical | accident | personal-safety | family | vehicle | unsafe | other), `ownerId` (id)
- **Sort:** `createdAt`, `state`, `escalationLevel`; default `createdAt` descending
- **Actions:**
  - `cancel` (`emergencies.write`; from `created`, `active`; reason required; destructive): Stops escalation and cancels unsent notifications. Use for false or duplicate alerts.
  - `close` (`emergencies.write`; from `created`, `active`; reason required): Marks the event as resolved and stops escalation.
  - `reopen` (`emergencies.write`; from `closed`, `cancelled`; reason required): Returns a closed or cancelled event to active so escalation can resume.

#### `check-ins`: Safety check-ins

- **Read:** `emergencies.read` (Administrator)
- **Filters:** `state` (scheduled | reminded | completed | overdue | snoozed | cancelled)
- **Sort:** `dueAt`, `createdAt`; default `dueAt` descending
- **Actions:**
  - `resolve` (`emergencies.write`; from `scheduled`, `reminded`, `overdue`, `snoozed`; reason required): Records that staff confirmed the person is safe or the check-in no longer applies. A missed check-in is not proof of an emergency.

#### `families`: Family groups

- **Read:** `families.read` (Administrator)
- **Filters:** `status` (active | suspended | closed)
- **Sort:** `createdAt`, `status`; default `createdAt` descending
- **Actions:**
  - `suspend` (`families.moderate`; from `active`; reason required; destructive): Stops family sharing and invitations for this group while it is investigated. Members keep their accounts. No location data is shown to staff.
  - `reactivate` (`families.moderate`; from `suspended`; reason required): Restores the family group.

#### `peer-support-requests`: Support requests

- **Read:** `incidents.read` (Administrator, Moderator)
- **Filters:** `status` (pending | accepted | declined | cancelled | closed | blocked | expired), `topic` (emotional-support | safety-planning | practical-guidance)
- **Sort:** `createdAt`, `status`; default `createdAt` descending
- **Actions:**
  - `cancel` (`incidents.moderate`; from `pending`, `accepted`; reason required; destructive): Cancels this request so the supporter is no longer asked to respond. Use for abuse or safety concerns; the reason is audited.

#### `peer-supporters`: Supporters

- **Read:** `incidents.read` (Administrator, Moderator)
- **Filters:** `available` (true | false)
- **Sort:** `createdAt`, `available`; default `createdAt` descending
- **Actions:**
  - `disable` (`incidents.moderate`; reason required; destructive): Stops this person receiving new requests. Supporters are community volunteers, not verified responders.

#### `peer-support-blocks`: Blocks

- **Read:** `incidents.read` (Administrator, Moderator)
- **Sort:** `createdAt`; default `createdAt` descending

#### `organizations`: Verified organizations

- **Read:** `organizations.read` (Administrator, Organization Reviewer)
- **Filters:** `status` (pending | verified | suspended | expired)
- **Sort:** `createdAt`, `name`; default `createdAt` descending
- **Edit:** `organizations.review`
- **Actions:**
  - `suspend` (`organizations.review`; from `verified`; reason required; destructive): Hides the organization from request routing. Verification never guarantees availability or response.
  - `reinstate` (`organizations.review`; from `suspended`, `expired`; reason required): Restores a suspended organization.
  - `link-operator` (`organizations.review`; from `verified`; reason required): Gives an existing HumanSafety user operational access for this organization in the HumanSafety mobile app. The person must already have an active account.

#### `organization-members`: Organization operators

- **Read:** `organizations.read` (Administrator, Organization Reviewer)
- **Filters:** `status` (active | suspended | removed), `role` (admin | operator)
- **Sort:** `createdAt`; default `createdAt` descending
- **Actions:**
  - `suspend` (`organizations.review`; from `active`; reason required; destructive): Blocks operational access immediately. Open cases stay assigned until an organization admin hands them back.
  - `reinstate` (`organizations.review`; from `suspended`; reason required): Restores operational access.
  - `remove` (`organizations.review`; from `active`, `suspended`; reason required; destructive): Ends the link between this person and the organization.

#### `directory-reports`: Public directory reports

- **Read:** `organizations.read` (Administrator, Organization Reviewer)
- **Filters:** `status` (new | reviewed | dismissed), `reason` (incorrect-contact | incorrect-address | closed-or-unavailable | incorrect-services | other), `source` (humansafety | openstreetmap)
- **Sort:** `createdAt`, `status`; default `createdAt` descending
- **Actions:**
  - `review` (`organizations.review`; from `new`; reason required): Records that the listing report was reviewed. Update or suspend the organization separately if needed.
  - `dismiss` (`organizations.review`; from `new`, `reviewed`; reason required; destructive): Closes the report without changing the organization listing.

#### `organization-applications`: Organization applications

- **Read:** `organizations.read` (Administrator, Organization Reviewer)
- **Filters:** `state` (pending | under-review | changes-requested | approved | rejected | suspended), `priority` (low | normal | high)
- **Sort:** `createdAt`, `organizationName`, `priority`; default `createdAt` descending
- **Actions:**
  - `start-review` (`organizations.review`; from `pending`, `changes-requested`; reason none): Moves the application into review and records the current reviewer.
  - `assign-to-me` (`organizations.review`; from `under-review`; reason required): Assigns an application already under review to the current reviewer.
  - `set-priority` (`organizations.review`; from `pending`, `under-review`, `changes-requested`; reason required): Sets the review priority for the application queue.
  - `request-changes` (`organizations.review`; from `pending`, `under-review`; reason required): Asks the applicant for corrections. The note is kept in the history.
  - `approve` (`organizations.review`; from `pending`, `under-review`, `changes-requested`; reason required): Creates a verified organization record and links an in-app applicant as its admin. Verification does not guarantee availability or response.
  - `reject` (`organizations.review`; from `pending`, `under-review`, `changes-requested`; reason required; destructive): Rejects the application with a recorded reason.

#### `organization-requests`: Organization requests

- **Read:** `organization-requests.read` (Administrator, Organization Reviewer)
- **Filters:** `state` (open | submitted | queued | delivered | acknowledged | accepted | declined | in-progress | completed | cancelled | expired | delivery-failed)
- **Sort:** `createdAt`, `state`; default `createdAt` descending
- **Actions:**
  - `cancel` (`organizations.review`; from `submitted`, `queued`, `delivered`, `acknowledged`, `accepted`, `in-progress`; reason required; destructive): Cancels the platform request. This does not contact any emergency service.
  - `expire` (`organizations.review`; from `submitted`, `queued`, `delivered`, `delivery-failed`; reason required): Closes a request that was never acknowledged.

#### `incidents`: Incident reports

- **Read:** `incidents.read` (Administrator, Moderator)
- **Filters:** `status` (open | submitted | triage | under-review | more-information | resolved | dismissed | appealed), `priority` (low | normal | high | critical)
- **Sort:** `createdAt`, `priority`, `status`; default `createdAt` descending
- **Actions:**
  - `assign-to-me` (`incidents.moderate`; from `submitted`, `triage`, `more-information`, `appealed`; reason none): Takes ownership and starts the review.
  - `request-information` (`incidents.moderate`; from `triage`, `under-review`; reason required): Asks the reporter for more detail.
  - `escalate` (`incidents.moderate`; from `submitted`, `triage`, `under-review`, `more-information`; reason required): Marks the report critical for senior review.
  - `resolve` (`incidents.moderate`; from `under-review`, `triage`; reason required): Records the outcome.
  - `dismiss` (`incidents.moderate`; from `submitted`, `triage`, `under-review`, `more-information`; reason required; destructive): Closes the report without action.

#### `peer-support-reports`: Peer-support reports

- **Read:** `incidents.read` (Administrator, Moderator)
- **Filters:** `status` (new | reviewing | resolved | dismissed), `category` (harassment | unsafe-advice | underage | spam | other)
- **Sort:** `createdAt`, `status`; default `createdAt` descending
- **Actions:**
  - `start-review` (`incidents.moderate`; from `new`; reason none): Assigns this report for moderator review.
  - `resolve` (`incidents.moderate`; from `new`, `reviewing`; reason required): Records the moderation outcome.
  - `dismiss` (`incidents.moderate`; from `new`, `reviewing`; reason required; destructive): Closes the report without further action.

#### `notifications`: Notification queue

- **Read:** `notifications.read` (Administrator)
- **Filters:** `state` (queued | sending | sent | provider-delivered | failed | cancelled), `channel` (push | sms | email | voice | in-app)
- **Sort:** `createdAt`, `state`, `attempts`; default `createdAt` descending
- **Actions:**
  - `retry` (`notifications.write`; from `failed`; reason required): Queues the message again. Delivery is only confirmed by the provider.
  - `cancel` (`notifications.write`; from `queued`, `failed`; reason required; destructive): Stops further delivery attempts.

#### `notification-templates`: Notification templates

- **Read:** `notifications.read` (Administrator)
- **Filters:** `state` (draft | active | retired), `channel` (push | sms | email | voice | in-app)
- **Sort:** `createdAt`, `key`; default `createdAt` descending
- **Create:** `notifications.write`
- **Edit:** `notifications.write`
- **Actions:**
  - `activate` (`notifications.write`; from `draft`; reason optional): Makes the template available to the notification service.
  - `retire` (`notifications.write`; from `active`; reason required; destructive): Stops the template from being used.

#### `ai-activity`: AI activity

- **Read:** `ai.metrics.read` (Administrator)
- **Filters:** `state` (active | deleted)
- **Sort:** `createdAt`; default `createdAt` descending

#### `plans`: VIP plans

- **Read:** `billing.read` (Administrator)
- **Filters:** `active` (bool)
- **Sort:** `createdAt`, `name`, `amountPaise`; default `createdAt` descending
- **Create:** `billing.write`
- **Edit:** `billing.write`
- **Actions:**
  - `activate` (`billing.write`; from `false`; reason required): Makes a fully configured plan purchasable in the app.
  - `deactivate` (`billing.write`; from `true`; reason required; destructive): Stops new purchases. Existing entitlements are unaffected.

#### `payments`: Payments

- **Read:** `billing.read` (Administrator)
- **Filters:** `status` (created | authorized | captured | failed | refunded)
- **Sort:** `createdAt`, `amountPaise`; default `createdAt` descending
- **Export CSV:** `billing.write`

#### `subscriptions`: Subscriptions

- **Read:** `billing.read` (Administrator)
- **Filters:** `status` (created | authenticated | active | pending | halted | cancelled | completed | expired)
- **Sort:** `createdAt`, `status`; default `createdAt` descending

#### `refunds`: Refunds

- **Read:** `billing.read` (Administrator)
- **Filters:** `state` (requested | pending | processed | failed | rejected)
- **Sort:** `createdAt`, `amountPaise`; default `createdAt` descending
- **Actions:**
  - `process` (`billing.write`; from `requested`; reason required): Sends the refund to Razorpay. Final status is confirmed by the provider webhook.
  - `reject` (`billing.write`; from `requested`; reason required; destructive): Declines the refund with a recorded reason.

#### `support-tickets`: Support tickets

- **Read:** `support.read` (Administrator, Support)
- **Filters:** `status` (open | assigned | resolved | closed), `priority` (low | normal | high), `unassigned` (bool)
- **Sort:** `createdAt`, `priority`, `status`; default `createdAt` descending
- **Actions:**
  - `assign-to-me` (`support.write`; from `open`, `assigned`; reason none): Takes ownership of the ticket.
  - `resolve` (`support.write`; from `open`, `assigned`; reason required): Marks the issue as resolved.
  - `close` (`support.write`; from `resolved`; reason optional): Closes the ticket permanently.
  - `reopen` (`support.write`; from `resolved`, `closed`; reason required): Returns the ticket to the open queue.

#### `contact-messages`: Contact inbox

- **Read:** `contact-messages.read` (Administrator, Support)
- **Filters:** `status` (new | reviewed | closed)
- **Sort:** `createdAt`, `status`; default `createdAt` descending
- **Actions:**
  - `mark-reviewed` (`contact-messages.write`; from `new`; reason none): Marks the message as read and triaged.
  - `close` (`contact-messages.write`; from `new`, `reviewed`; reason none): Closes the message.

#### `audit-logs`: Audit log

- **Read:** `audit.read` (Administrator)
- **Filters:** `actorType` (user | staff | system), `resourceType` (text)
- **Sort:** `createdAt`, `action`; default `createdAt` descending
- **Export CSV:** `audit.export`

#### `security-events`: Security events

- **Read:** `security.read` (Administrator)
- **Filters:** `actorType` (user | staff | system), `resourceType` (text)
- **Sort:** `createdAt`, `action`; default `createdAt` descending

## 7. Webhooks and scheduled jobs

**Razorpay** (`POST /webhooks/razorpay`): signature is `HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)` in `x-razorpay-signature`, compared in constant time against the exact raw bytes before the body is parsed. Razorpay sends no timestamp, so replay safety comes from event de-duplication: the `x-razorpay-event-id` (or a hash of the payload) is stored, an already-processed event returns `{ deduplicated: true }` and changes nothing, and a half-processed event is retried. Capture, refund and subscription events update payments and entitlements; browser "success" alone never grants VIP.

**Twilio SMS status** (`POST /webhooks/sms/{provider}`): `x-twilio-signature` is validated over the full URL and sorted form parameters. **Resend email events** (`POST /webhooks/email/{provider}`): Svix headers `svix-id`, `svix-timestamp`, `svix-signature`; the signed content is `id.timestamp.rawBody` and stale timestamps are rejected. Provider status moves a notification to `provider-delivered` or `failed`; only these webhooks can set a delivered state.

**Scheduled jobs** are `GET` (a manual `POST` is also accepted) with the cron secret. Each job runs under a lock, so an overlapping invocation answers `{ skipped: "already-running" }`. Start, finish, status and error name are recorded per job. Jobs are idempotent and bounded.

| Job | Schedule |
|---|---|
| `/api/v1/jobs/check-in-scheduler` | every 5 minutes |
| `/api/v1/jobs/process-notification-outbox` | every minute |
| `/api/v1/jobs/process-device-events` | every minute |
| `/api/v1/jobs/process-emergency-escalations` | every 5 minutes |
| `/api/v1/jobs/reconcile-payments` | every 15 minutes |
| `/api/v1/jobs/expire-sessions-and-tokens` | hourly |
| `/api/v1/jobs/purge-expired-data` | daily 03:00 UTC |

## 8. Examples

Values are fictional. Phone numbers and identifiers are placeholders.

**Sign in**

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "phone": "+910000000001", "password": "••••••••", "device": { "installationId": "inst-7f3a91c2", "platform": "android", "label": "Pixel 8", "appVersion": "1.0.0" } }
```
```json
{ "success": true, "data": { "user": { "id": "665f0c0a1b2c3d4e5f607181", "displayName": "Asha", "phone": "+910000000001" }, "deviceId": "665f0c0a1b2c3d4e5f607182", "accessToken": "<token>", "tokenType": "Bearer", "expiresInSeconds": 900, "refreshToken": "<token>", "refreshExpiresInSeconds": 2592000 }, "meta": { "requestId": "req_…", "timestamp": "2026-01-01T00:00:00.000Z" } }
```

**Refresh** `POST /auth/token/refresh` with `{ "refreshToken": "<token>" }` returns a new pair. Sending the old token again returns `401 REFRESH_TOKEN_REUSED` and ends that device's session.

**Create an emergency**

```http
POST /api/v1/emergencies
Authorization: Bearer <accessToken>
Idempotency-Key: 8f1d2c64-3b0e-4f7a-9c11-5d2e7a6b9f10

{ "category": "personal-safety", "note": "Followed on my way home", "locationSnapshot": { "lat": 28.61, "lng": 77.2, "accuracy": 25 } }
```
```json
{ "success": true, "data": { "id": "665f0c0a1b2c3d4e5f607190", "state": "active", "recipientCount": 2, "deliveryStatus": "queued-not-yet-delivered" } }
```

**Start a location share** `POST /location-shares` with `{ "purpose": "Walking home", "recipientIds": ["665f0c0a1b2c3d4e5f607183"], "consentVersion": "2026-01", "precision": "approximate", "expiresInMinutes": 60 }`. A recipient who is not an active, consenting trusted contact returns `422 RECIPIENT_NOT_ALLOWED`.

**Ask an organization for help** `POST /organization-requests` (with `Idempotency-Key`) and `{ "organizationId": "665f0c0a1b2c3d4e5f607195", "dataScope": ["identity", "location"], "location": { "lat": 28.61, "lng": 77.2 }, "note": "Need transport to the clinic" }` returns `{ "id": "…", "state": "submitted", "disclaimer": "HumanSafety requests are not emergency-service dispatch…" }`.

**Organization accepts a case** `POST /org/{organizationId}/cases/{caseId}/actions/accept` with `{ "messageToRequester": "We are preparing a vehicle" }` returns `{ "id": "…", "state": "accepted" }`. A second operator trying to accept returns `409 ALREADY_ASSIGNED`.

**Device event** `POST /device-events` (with `Idempotency-Key`) and `{ "type": "crash-suspected", "occurredAt": "2026-01-01T10:00:00.000Z", "confidence": 0.82, "summary": { "peakG": 7.4 } }` returns `{ "state": "received", "action": "ask-user-to-confirm" }`. No emergency exists until the person calls `POST /device-events/{eventId}/confirm`.

**Error**

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Use an international phone number, e.g. +919876543210.", "details": [ { "path": "phone", "message": "Use an international phone number, e.g. +919876543210." } ] }, "meta": { "requestId": "req_…", "timestamp": "2026-01-01T00:00:00.000Z" } }
```

## 9. Route-to-source mapping

| Endpoint | Source file |
|---|---|
| `GET /api/v1/admin/attachments/{attachmentId}` | `src/app/api/v1/admin/attachments/[attachmentId]/route.ts` |
| `GET /api/v1/admin/notifications/announcements` | `src/app/api/v1/admin/notifications/announcements/route.ts` |
| `POST /api/v1/admin/notifications/announcements` | `src/app/api/v1/admin/notifications/announcements/route.ts` |
| `GET /api/v1/admin/notifications/inbox` | `src/app/api/v1/admin/notifications/inbox/route.ts` |
| `PATCH /api/v1/admin/notifications/inbox` | `src/app/api/v1/admin/notifications/inbox/route.ts` |
| `GET /api/v1/admin/profile` | `src/app/api/v1/admin/profile/route.ts` |
| `PATCH /api/v1/admin/profile` | `src/app/api/v1/admin/profile/route.ts` |
| `POST /api/v1/admin/profile/password` | `src/app/api/v1/admin/profile/password/route.ts` |
| `GET /api/v1/admin/profile/sessions` | `src/app/api/v1/admin/profile/sessions/route.ts` |
| `POST /api/v1/admin/profile/sessions` | `src/app/api/v1/admin/profile/sessions/route.ts` |
| `DELETE /api/v1/admin/profile/sessions/{sessionId}` | `src/app/api/v1/admin/profile/sessions/[sessionId]/route.ts` |
| `GET /api/v1/admin/resources/{resource}` | `src/app/api/v1/admin/resources/[resource]/route.ts` |
| `POST /api/v1/admin/resources/{resource}` | `src/app/api/v1/admin/resources/[resource]/route.ts` |
| `GET /api/v1/admin/resources/{resource}/{id}` | `src/app/api/v1/admin/resources/[resource]/[id]/route.ts` |
| `PATCH /api/v1/admin/resources/{resource}/{id}` | `src/app/api/v1/admin/resources/[resource]/[id]/route.ts` |
| `POST /api/v1/admin/resources/{resource}/{id}/actions/{action}` | `src/app/api/v1/admin/resources/[resource]/[id]/actions/[action]/route.ts` |
| `GET /api/v1/admin/resources/{resource}/export` | `src/app/api/v1/admin/resources/[resource]/export/route.ts` |
| `GET /api/v1/admin/settings` | `src/app/api/v1/admin/settings/route.ts` |
| `PUT /api/v1/admin/settings/{key}` | `src/app/api/v1/admin/settings/[key]/route.ts` |
| `POST /api/v1/admin/settings/{key}/revert` | `src/app/api/v1/admin/settings/[key]/revert/route.ts` |
| `GET /api/v1/admin/staff` | `src/app/api/v1/admin/staff/route.ts` |
| `POST /api/v1/admin/staff` | `src/app/api/v1/admin/staff/route.ts` |
| `GET /api/v1/admin/staff/{staffId}` | `src/app/api/v1/admin/staff/[staffId]/route.ts` |
| `PATCH /api/v1/admin/staff/{staffId}` | `src/app/api/v1/admin/staff/[staffId]/route.ts` |
| `POST /api/v1/admin/staff/{staffId}/mfa` | `src/app/api/v1/admin/staff/[staffId]/mfa/route.ts` |
| `PUT /api/v1/admin/staff/{staffId}/permissions` | `src/app/api/v1/admin/staff/[staffId]/permissions/route.ts` |
| `POST /api/v1/admin/staff/{staffId}/resend-invitation` | `src/app/api/v1/admin/staff/[staffId]/resend-invitation/route.ts` |
| `POST /api/v1/admin/staff/{staffId}/revoke-sessions` | `src/app/api/v1/admin/staff/[staffId]/revoke-sessions/route.ts` |
| `POST /api/v1/admin/support/tickets/{ticketId}/messages` | `src/app/api/v1/admin/support/tickets/[ticketId]/messages/route.ts` |
| `GET /api/v1/ai/conversations` | `src/app/api/v1/ai/conversations/route.ts` |
| `POST /api/v1/ai/conversations` | `src/app/api/v1/ai/conversations/route.ts` |
| `GET /api/v1/ai/conversations/{conversationId}` | `src/app/api/v1/ai/conversations/[conversationId]/route.ts` |
| `DELETE /api/v1/ai/conversations/{conversationId}` | `src/app/api/v1/ai/conversations/[conversationId]/route.ts` |
| `POST /api/v1/ai/conversations/{conversationId}/messages` | `src/app/api/v1/ai/conversations/[conversationId]/messages/route.ts` |
| `GET /api/v1/ai/status` | `src/app/api/v1/ai/status/route.ts` |
| `POST /api/v1/auth/admin/login` | `src/app/api/v1/auth/admin/login/route.ts` |
| `POST /api/v1/auth/admin/logout` | `src/app/api/v1/auth/admin/logout/route.ts` |
| `POST /api/v1/auth/admin/mfa/verify` | `src/app/api/v1/auth/admin/mfa/verify/route.ts` |
| `POST /api/v1/auth/admin/password/first-change` | `src/app/api/v1/auth/admin/password/first-change/route.ts` |
| `POST /api/v1/auth/admin/password/forgot` | `src/app/api/v1/auth/admin/password/forgot/route.ts` |
| `POST /api/v1/auth/admin/password/reset` | `src/app/api/v1/auth/admin/password/reset/route.ts` |
| `GET /api/v1/auth/admin/session` | `src/app/api/v1/auth/admin/session/route.ts` |
| `POST /api/v1/auth/login` | `src/app/api/v1/auth/login/route.ts` |
| `POST /api/v1/auth/logout-all` | `src/app/api/v1/auth/logout-all/route.ts` |
| `POST /api/v1/auth/mfa/disable` | `src/app/api/v1/auth/mfa/disable/route.ts` |
| `POST /api/v1/auth/mfa/recovery` | `src/app/api/v1/auth/mfa/recovery/route.ts` |
| `POST /api/v1/auth/mfa/setup` | `src/app/api/v1/auth/mfa/setup/route.ts` |
| `POST /api/v1/auth/mfa/verify-setup` | `src/app/api/v1/auth/mfa/verify-setup/route.ts` |
| `POST /api/v1/auth/otp/request` | `src/app/api/v1/auth/otp/request/route.ts` |
| `POST /api/v1/auth/otp/verify` | `src/app/api/v1/auth/otp/verify/route.ts` |
| `POST /api/v1/auth/password/forgot` | `src/app/api/v1/auth/password/forgot/route.ts` |
| `POST /api/v1/auth/password/reset` | `src/app/api/v1/auth/password/reset/route.ts` |
| `POST /api/v1/auth/register` | `src/app/api/v1/auth/register/route.ts` |
| `GET /api/v1/auth/session` | `src/app/api/v1/auth/session/route.ts` |
| `POST /api/v1/auth/session` | `src/app/api/v1/auth/session/route.ts` |
| `POST /api/v1/auth/token/refresh` | `src/app/api/v1/auth/token/refresh/route.ts` |
| `POST /api/v1/auth/web-session` | `src/app/api/v1/auth/web-session/route.ts` |
| `POST /api/v1/billing/orders` | `src/app/api/v1/billing/orders/route.ts` |
| `POST /api/v1/billing/payments/verify` | `src/app/api/v1/billing/payments/verify/route.ts` |
| `GET /api/v1/billing/plans` | `src/app/api/v1/billing/plans/route.ts` |
| `POST /api/v1/billing/refund-requests` | `src/app/api/v1/billing/refund-requests/route.ts` |
| `GET /api/v1/billing/subscriptions` | `src/app/api/v1/billing/subscriptions/route.ts` |
| `POST /api/v1/billing/subscriptions` | `src/app/api/v1/billing/subscriptions/route.ts` |
| `GET /api/v1/check-ins` | `src/app/api/v1/check-ins/route.ts` |
| `POST /api/v1/check-ins` | `src/app/api/v1/check-ins/route.ts` |
| `PATCH /api/v1/check-ins/{checkInId}` | `src/app/api/v1/check-ins/[checkInId]/route.ts` |
| `POST /api/v1/check-ins/{checkInId}/cancel` | `src/app/api/v1/check-ins/[checkInId]/cancel/route.ts` |
| `POST /api/v1/check-ins/{checkInId}/complete` | `src/app/api/v1/check-ins/[checkInId]/complete/route.ts` |
| `POST /api/v1/check-ins/{checkInId}/snooze` | `src/app/api/v1/check-ins/[checkInId]/snooze/route.ts` |
| `GET /api/v1/device-events` | `src/app/api/v1/device-events/route.ts` |
| `POST /api/v1/device-events` | `src/app/api/v1/device-events/route.ts` |
| `POST /api/v1/device-events/{eventId}/auto-confirm` | `src/app/api/v1/device-events/[eventId]/auto-confirm/route.ts` |
| `POST /api/v1/device-events/{eventId}/confirm` | `src/app/api/v1/device-events/[eventId]/confirm/route.ts` |
| `POST /api/v1/device-events/{eventId}/dismiss` | `src/app/api/v1/device-events/[eventId]/dismiss/route.ts` |
| `GET /api/v1/devices` | `src/app/api/v1/devices/route.ts` |
| `PATCH /api/v1/devices/{deviceId}` | `src/app/api/v1/devices/[deviceId]/route.ts` |
| `DELETE /api/v1/devices/{deviceId}` | `src/app/api/v1/devices/[deviceId]/route.ts` |
| `PUT /api/v1/devices/{deviceId}/push-token` | `src/app/api/v1/devices/[deviceId]/push-token/route.ts` |
| `DELETE /api/v1/devices/{deviceId}/push-token` | `src/app/api/v1/devices/[deviceId]/push-token/route.ts` |
| `GET /api/v1/emergencies` | `src/app/api/v1/emergencies/route.ts` |
| `POST /api/v1/emergencies` | `src/app/api/v1/emergencies/route.ts` |
| `GET /api/v1/emergencies/{emergencyId}` | `src/app/api/v1/emergencies/[emergencyId]/route.ts` |
| `POST /api/v1/emergencies/{emergencyId}/cancel` | `src/app/api/v1/emergencies/[emergencyId]/cancel/route.ts` |
| `GET /api/v1/emergencies/{emergencyId}/recipients` | `src/app/api/v1/emergencies/[emergencyId]/recipients/route.ts` |
| `POST /api/v1/emergencies/{emergencyId}/recipients/{recipientId}/acknowledge` | `src/app/api/v1/emergencies/[emergencyId]/recipients/[recipientId]/acknowledge/route.ts` |
| `POST /api/v1/emergencies/{emergencyId}/resend-email` | `src/app/api/v1/emergencies/[emergencyId]/resend-email/route.ts` |
| `POST /api/v1/emergencies/{emergencyId}/resolve` | `src/app/api/v1/emergencies/[emergencyId]/resolve/route.ts` |
| `POST /api/v1/emergencies/{emergencyId}/updates` | `src/app/api/v1/emergencies/[emergencyId]/updates/route.ts` |
| `GET /api/v1/emergencies/incoming` | `src/app/api/v1/emergencies/incoming/route.ts` |
| `GET /api/v1/emergencies/incoming/{emergencyId}` | `src/app/api/v1/emergencies/incoming/[emergencyId]/route.ts` |
| `POST /api/v1/emergencies/test` | `src/app/api/v1/emergencies/test/route.ts` |
| `GET /api/v1/families` | `src/app/api/v1/families/route.ts` |
| `POST /api/v1/families` | `src/app/api/v1/families/route.ts` |
| `GET /api/v1/families/{familyId}` | `src/app/api/v1/families/[familyId]/route.ts` |
| `PATCH /api/v1/families/{familyId}` | `src/app/api/v1/families/[familyId]/route.ts` |
| `GET /api/v1/families/{familyId}/alert-preferences` | `src/app/api/v1/families/[familyId]/alert-preferences/route.ts` |
| `PATCH /api/v1/families/{familyId}/alert-preferences` | `src/app/api/v1/families/[familyId]/alert-preferences/route.ts` |
| `GET /api/v1/families/{familyId}/invitations` | `src/app/api/v1/families/[familyId]/invitations/route.ts` |
| `POST /api/v1/families/{familyId}/invitations` | `src/app/api/v1/families/[familyId]/invitations/route.ts` |
| `DELETE /api/v1/families/{familyId}/invitations/{invitationId}` | `src/app/api/v1/families/[familyId]/invitations/[invitationId]/route.ts` |
| `GET /api/v1/families/{familyId}/invite-links` | `src/app/api/v1/families/[familyId]/invite-links/route.ts` |
| `POST /api/v1/families/{familyId}/invite-links` | `src/app/api/v1/families/[familyId]/invite-links/route.ts` |
| `DELETE /api/v1/families/{familyId}/invite-links/{linkId}` | `src/app/api/v1/families/[familyId]/invite-links/[linkId]/route.ts` |
| `GET /api/v1/families/{familyId}/journeys` | `src/app/api/v1/families/[familyId]/journeys/route.ts` |
| `POST /api/v1/families/{familyId}/journeys` | `src/app/api/v1/families/[familyId]/journeys/route.ts` |
| `PATCH /api/v1/families/{familyId}/journeys/{journeyId}` | `src/app/api/v1/families/[familyId]/journeys/[journeyId]/route.ts` |
| `POST /api/v1/families/{familyId}/journeys/{journeyId}/updates` | `src/app/api/v1/families/[familyId]/journeys/[journeyId]/updates/route.ts` |
| `POST /api/v1/families/{familyId}/leave` | `src/app/api/v1/families/[familyId]/leave/route.ts` |
| `GET /api/v1/families/{familyId}/location-shares` | `src/app/api/v1/families/[familyId]/location-shares/route.ts` |
| `POST /api/v1/families/{familyId}/location-shares` | `src/app/api/v1/families/[familyId]/location-shares/route.ts` |
| `PATCH /api/v1/families/{familyId}/location-shares/{shareId}` | `src/app/api/v1/families/[familyId]/location-shares/[shareId]/route.ts` |
| `DELETE /api/v1/families/{familyId}/location-shares/{shareId}` | `src/app/api/v1/families/[familyId]/location-shares/[shareId]/route.ts` |
| `POST /api/v1/families/{familyId}/location-shares/{shareId}/updates` | `src/app/api/v1/families/[familyId]/location-shares/[shareId]/updates/route.ts` |
| `GET /api/v1/families/{familyId}/locations` | `src/app/api/v1/families/[familyId]/locations/route.ts` |
| `GET /api/v1/families/{familyId}/members` | `src/app/api/v1/families/[familyId]/members/route.ts` |
| `PATCH /api/v1/families/{familyId}/members/{memberId}` | `src/app/api/v1/families/[familyId]/members/[memberId]/route.ts` |
| `DELETE /api/v1/families/{familyId}/members/{memberId}` | `src/app/api/v1/families/[familyId]/members/[memberId]/route.ts` |
| `GET /api/v1/families/{familyId}/safe-places` | `src/app/api/v1/families/[familyId]/safe-places/route.ts` |
| `POST /api/v1/families/{familyId}/safe-places` | `src/app/api/v1/families/[familyId]/safe-places/route.ts` |
| `DELETE /api/v1/families/{familyId}/safe-places/{safePlaceId}` | `src/app/api/v1/families/[familyId]/safe-places/[safePlaceId]/route.ts` |
| `POST /api/v1/families/{familyId}/transfer-ownership` | `src/app/api/v1/families/[familyId]/transfer-ownership/route.ts` |
| `GET /api/v1/families/invitations` | `src/app/api/v1/families/invitations/route.ts` |
| `POST /api/v1/families/invitations/{invitationId}/accept` | `src/app/api/v1/families/invitations/[invitationId]/accept/route.ts` |
| `POST /api/v1/families/invitations/{invitationId}/decline` | `src/app/api/v1/families/invitations/[invitationId]/decline/route.ts` |
| `POST /api/v1/families/join` | `src/app/api/v1/families/join/route.ts` |
| `GET /api/v1/health/live` | `src/app/api/v1/health/live/route.ts` |
| `GET /api/v1/health/ready` | `src/app/api/v1/health/ready/route.ts` |
| `GET /api/v1/incidents` | `src/app/api/v1/incidents/route.ts` |
| `POST /api/v1/incidents` | `src/app/api/v1/incidents/route.ts` |
| `GET /api/v1/incidents/{incidentId}` | `src/app/api/v1/incidents/[incidentId]/route.ts` |
| `POST /api/v1/incidents/{incidentId}/attachments` | `src/app/api/v1/incidents/[incidentId]/attachments/route.ts` |
| `POST /api/v1/incidents/{incidentId}/information` | `src/app/api/v1/incidents/[incidentId]/information/route.ts` |
| `GET /api/v1/jobs/check-in-scheduler` | `src/app/api/v1/jobs/check-in-scheduler/route.ts` |
| `POST /api/v1/jobs/check-in-scheduler` | `src/app/api/v1/jobs/check-in-scheduler/route.ts` |
| `GET /api/v1/jobs/expire-sessions-and-tokens` | `src/app/api/v1/jobs/expire-sessions-and-tokens/route.ts` |
| `POST /api/v1/jobs/expire-sessions-and-tokens` | `src/app/api/v1/jobs/expire-sessions-and-tokens/route.ts` |
| `GET /api/v1/jobs/process-device-events` | `src/app/api/v1/jobs/process-device-events/route.ts` |
| `POST /api/v1/jobs/process-device-events` | `src/app/api/v1/jobs/process-device-events/route.ts` |
| `GET /api/v1/jobs/process-emergency-escalations` | `src/app/api/v1/jobs/process-emergency-escalations/route.ts` |
| `POST /api/v1/jobs/process-emergency-escalations` | `src/app/api/v1/jobs/process-emergency-escalations/route.ts` |
| `GET /api/v1/jobs/process-notification-outbox` | `src/app/api/v1/jobs/process-notification-outbox/route.ts` |
| `POST /api/v1/jobs/process-notification-outbox` | `src/app/api/v1/jobs/process-notification-outbox/route.ts` |
| `GET /api/v1/jobs/purge-expired-data` | `src/app/api/v1/jobs/purge-expired-data/route.ts` |
| `POST /api/v1/jobs/purge-expired-data` | `src/app/api/v1/jobs/purge-expired-data/route.ts` |
| `GET /api/v1/jobs/reconcile-payments` | `src/app/api/v1/jobs/reconcile-payments/route.ts` |
| `POST /api/v1/jobs/reconcile-payments` | `src/app/api/v1/jobs/reconcile-payments/route.ts` |
| `GET /api/v1/location-shares` | `src/app/api/v1/location-shares/route.ts` |
| `POST /api/v1/location-shares` | `src/app/api/v1/location-shares/route.ts` |
| `PATCH /api/v1/location-shares/{shareId}` | `src/app/api/v1/location-shares/[shareId]/route.ts` |
| `GET /api/v1/location-shares/{shareId}/access-log` | `src/app/api/v1/location-shares/[shareId]/access-log/route.ts` |
| `GET /api/v1/location-shares/{shareId}/latest` | `src/app/api/v1/location-shares/[shareId]/latest/route.ts` |
| `POST /api/v1/location-shares/{shareId}/stop` | `src/app/api/v1/location-shares/[shareId]/stop/route.ts` |
| `POST /api/v1/location-shares/{shareId}/updates` | `src/app/api/v1/location-shares/[shareId]/updates/route.ts` |
| `GET /api/v1/location-shares/incoming` | `src/app/api/v1/location-shares/incoming/route.ts` |
| `GET /api/v1/notification-preferences` | `src/app/api/v1/notification-preferences/route.ts` |
| `PUT /api/v1/notification-preferences` | `src/app/api/v1/notification-preferences/route.ts` |
| `GET /api/v1/notifications` | `src/app/api/v1/notifications/route.ts` |
| `DELETE /api/v1/notifications/{notificationId}` | `src/app/api/v1/notifications/[notificationId]/route.ts` |
| `POST /api/v1/notifications/read` | `src/app/api/v1/notifications/read/route.ts` |
| `GET /api/v1/notifications/unread-count` | `src/app/api/v1/notifications/unread-count/route.ts` |
| `PUT /api/v1/org/{organizationId}/availability` | `src/app/api/v1/org/[organizationId]/availability/route.ts` |
| `GET /api/v1/org/{organizationId}/cases` | `src/app/api/v1/org/[organizationId]/cases/route.ts` |
| `GET /api/v1/org/{organizationId}/cases/{caseId}` | `src/app/api/v1/org/[organizationId]/cases/[caseId]/route.ts` |
| `POST /api/v1/org/{organizationId}/cases/{caseId}/actions/{action}` | `src/app/api/v1/org/[organizationId]/cases/[caseId]/actions/[action]/route.ts` |
| `POST /api/v1/org/{organizationId}/cases/{caseId}/updates` | `src/app/api/v1/org/[organizationId]/cases/[caseId]/updates/route.ts` |
| `POST /api/v1/org/{organizationId}/me/location` | `src/app/api/v1/org/[organizationId]/me/location/route.ts` |
| `PUT /api/v1/org/{organizationId}/me/status` | `src/app/api/v1/org/[organizationId]/me/status/route.ts` |
| `GET /api/v1/org/{organizationId}/members` | `src/app/api/v1/org/[organizationId]/members/route.ts` |
| `GET /api/v1/org/{organizationId}/profile` | `src/app/api/v1/org/[organizationId]/profile/route.ts` |
| `PATCH /api/v1/org/{organizationId}/profile` | `src/app/api/v1/org/[organizationId]/profile/route.ts` |
| `GET /api/v1/org/applications` | `src/app/api/v1/org/applications/route.ts` |
| `POST /api/v1/org/applications` | `src/app/api/v1/org/applications/route.ts` |
| `POST /api/v1/org/applications/{applicationId}/link` | `src/app/api/v1/org/applications/[applicationId]/link/route.ts` |
| `GET /api/v1/org/memberships` | `src/app/api/v1/org/memberships/route.ts` |
| `GET /api/v1/organization-requests` | `src/app/api/v1/organization-requests/route.ts` |
| `POST /api/v1/organization-requests` | `src/app/api/v1/organization-requests/route.ts` |
| `GET /api/v1/organization-requests/{requestId}` | `src/app/api/v1/organization-requests/[requestId]/route.ts` |
| `POST /api/v1/organization-requests/{requestId}/cancel` | `src/app/api/v1/organization-requests/[requestId]/cancel/route.ts` |
| `GET /api/v1/organizations/{organizationId}` | `src/app/api/v1/organizations/[organizationId]/route.ts` |
| `GET /api/v1/organizations/nearby` | `src/app/api/v1/organizations/nearby/route.ts` |
| `GET /api/v1/peer-support/availability` | `src/app/api/v1/peer-support/availability/route.ts` |
| `PUT /api/v1/peer-support/availability` | `src/app/api/v1/peer-support/availability/route.ts` |
| `GET /api/v1/peer-support/blocks` | `src/app/api/v1/peer-support/blocks/route.ts` |
| `POST /api/v1/peer-support/blocks` | `src/app/api/v1/peer-support/blocks/route.ts` |
| `DELETE /api/v1/peer-support/blocks/{userId}` | `src/app/api/v1/peer-support/blocks/[userId]/route.ts` |
| `GET /api/v1/peer-support/matches` | `src/app/api/v1/peer-support/matches/route.ts` |
| `POST /api/v1/peer-support/reports` | `src/app/api/v1/peer-support/reports/route.ts` |
| `GET /api/v1/peer-support/requests` | `src/app/api/v1/peer-support/requests/route.ts` |
| `POST /api/v1/peer-support/requests` | `src/app/api/v1/peer-support/requests/route.ts` |
| `POST /api/v1/peer-support/requests/{requestId}/accept` | `src/app/api/v1/peer-support/requests/[requestId]/accept/route.ts` |
| `POST /api/v1/peer-support/requests/{requestId}/close` | `src/app/api/v1/peer-support/requests/[requestId]/close/route.ts` |
| `POST /api/v1/peer-support/requests/{requestId}/decline` | `src/app/api/v1/peer-support/requests/[requestId]/decline/route.ts` |
| `GET /api/v1/privacy/consents` | `src/app/api/v1/privacy/consents/route.ts` |
| `POST /api/v1/privacy/consents` | `src/app/api/v1/privacy/consents/route.ts` |
| `GET /api/v1/privacy/requests` | `src/app/api/v1/privacy/requests/route.ts` |
| `POST /api/v1/privacy/requests` | `src/app/api/v1/privacy/requests/route.ts` |
| `POST /api/v1/privacy/requests/{requestId}/cancel` | `src/app/api/v1/privacy/requests/[requestId]/cancel/route.ts` |
| `POST /api/v1/privacy/requests/{requestId}/download` | `src/app/api/v1/privacy/requests/[requestId]/download/route.ts` |
| `GET /api/v1/profile` | `src/app/api/v1/profile/route.ts` |
| `PATCH /api/v1/profile` | `src/app/api/v1/profile/route.ts` |
| `GET /api/v1/profile/avatar` | `src/app/api/v1/profile/avatar/route.ts` |
| `POST /api/v1/profile/avatar` | `src/app/api/v1/profile/avatar/route.ts` |
| `POST /api/v1/profile/email/request-verification` | `src/app/api/v1/profile/email/request-verification/route.ts` |
| `POST /api/v1/profile/email/verify` | `src/app/api/v1/profile/email/verify/route.ts` |
| `GET /api/v1/profile/emergency-details` | `src/app/api/v1/profile/emergency-details/route.ts` |
| `PUT /api/v1/profile/emergency-details` | `src/app/api/v1/profile/emergency-details/route.ts` |
| `DELETE /api/v1/profile/emergency-details` | `src/app/api/v1/profile/emergency-details/route.ts` |
| `GET /api/v1/profile/entitlements` | `src/app/api/v1/profile/entitlements/route.ts` |
| `POST /api/v1/profile/phone/request-verification` | `src/app/api/v1/profile/phone/request-verification/route.ts` |
| `POST /api/v1/profile/phone/verify` | `src/app/api/v1/profile/phone/verify/route.ts` |
| `GET /api/v1/protection/activity` | `src/app/api/v1/protection/activity/route.ts` |
| `PUT /api/v1/protection/activity` | `src/app/api/v1/protection/activity/route.ts` |
| `DELETE /api/v1/protection/activity` | `src/app/api/v1/protection/activity/route.ts` |
| `GET /api/v1/public/app-release` | `src/app/api/v1/public/app-release/route.ts` |
| `GET /api/v1/public/config` | `src/app/api/v1/public/config/route.ts` |
| `POST /api/v1/public/contact` | `src/app/api/v1/public/contact/route.ts` |
| `GET /api/v1/public/emergency-directory` | `src/app/api/v1/public/emergency-directory/route.ts` |
| `POST /api/v1/public/emergency-directory/reports` | `src/app/api/v1/public/emergency-directory/reports/route.ts` |
| `GET /api/v1/public/emergency-places` | `src/app/api/v1/public/emergency-places/route.ts` |
| `GET /api/v1/public/emergency/{token}` | `src/app/api/v1/public/emergency/[token]/route.ts` |
| `GET /api/v1/public/faq` | `src/app/api/v1/public/faq/route.ts` |
| `GET /api/v1/public/geocode` | `src/app/api/v1/public/geocode/route.ts` |
| `GET /api/v1/public/maintenance` | `src/app/api/v1/public/maintenance/route.ts` |
| `POST /api/v1/public/organization-applications` | `src/app/api/v1/public/organization-applications/route.ts` |
| `POST /api/v1/public/organization-applications/{applicationId}/documents` | `src/app/api/v1/public/organization-applications/[applicationId]/documents/route.ts` |
| `POST /api/v1/public/organization-applications/status` | `src/app/api/v1/public/organization-applications/status/route.ts` |
| `GET /api/v1/public/organization-categories` | `src/app/api/v1/public/organization-categories/route.ts` |
| `GET /api/v1/public/pricing` | `src/app/api/v1/public/pricing/route.ts` |
| `GET /api/v1/public/trusted-contact-invite/{token}` | `src/app/api/v1/public/trusted-contact-invite/[token]/route.ts` |
| `POST /api/v1/public/trusted-contact-invite/{token}` | `src/app/api/v1/public/trusted-contact-invite/[token]/route.ts` |
| `GET /api/v1/sos-preferences` | `src/app/api/v1/sos-preferences/route.ts` |
| `PUT /api/v1/sos-preferences` | `src/app/api/v1/sos-preferences/route.ts` |
| `GET /api/v1/support/tickets` | `src/app/api/v1/support/tickets/route.ts` |
| `POST /api/v1/support/tickets` | `src/app/api/v1/support/tickets/route.ts` |
| `GET /api/v1/support/tickets/{ticketId}` | `src/app/api/v1/support/tickets/[ticketId]/route.ts` |
| `POST /api/v1/support/tickets/{ticketId}/messages` | `src/app/api/v1/support/tickets/[ticketId]/messages/route.ts` |
| `GET /api/v1/trusted-contacts` | `src/app/api/v1/trusted-contacts/route.ts` |
| `POST /api/v1/trusted-contacts` | `src/app/api/v1/trusted-contacts/route.ts` |
| `PATCH /api/v1/trusted-contacts/{contactId}` | `src/app/api/v1/trusted-contacts/[contactId]/route.ts` |
| `DELETE /api/v1/trusted-contacts/{contactId}` | `src/app/api/v1/trusted-contacts/[contactId]/route.ts` |
| `POST /api/v1/trusted-contacts/{contactId}/accept` | `src/app/api/v1/trusted-contacts/[contactId]/accept/route.ts` |
| `POST /api/v1/trusted-contacts/{contactId}/activate` | `src/app/api/v1/trusted-contacts/[contactId]/activate/route.ts` |
| `POST /api/v1/trusted-contacts/{contactId}/decline` | `src/app/api/v1/trusted-contacts/[contactId]/decline/route.ts` |
| `POST /api/v1/trusted-contacts/{contactId}/email-invitation` | `src/app/api/v1/trusted-contacts/[contactId]/email-invitation/route.ts` |
| `POST /api/v1/trusted-contacts/{contactId}/leave` | `src/app/api/v1/trusted-contacts/[contactId]/leave/route.ts` |
| `PATCH /api/v1/trusted-contacts/{contactId}/voice-consent` | `src/app/api/v1/trusted-contacts/[contactId]/voice-consent/route.ts` |
| `GET /api/v1/trusted-contacts/incoming` | `src/app/api/v1/trusted-contacts/incoming/route.ts` |
| `POST /api/v1/webhooks/email/{provider}` | `src/app/api/v1/webhooks/email/[provider]/route.ts` |
| `POST /api/v1/webhooks/razorpay` | `src/app/api/v1/webhooks/razorpay/route.ts` |
| `POST /api/v1/webhooks/sms/{provider}` | `src/app/api/v1/webhooks/sms/[provider]/route.ts` |
| `POST /api/v1/webhooks/voice/{provider}` | `src/app/api/v1/webhooks/voice/[provider]/route.ts` |
