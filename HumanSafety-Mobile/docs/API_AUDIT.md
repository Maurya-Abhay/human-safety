# HumanSafety Mobile: Backend API Audit

Audit date: 2026-12-06. The previous audit in this file used an older backend
archive and stale counts; this document replaces those figures.

## Current contract snapshot

The route snapshot was regenerated from the current `HumanSafety-Next` source
with `node scripts/extract-backend-routes.mjs ../HumanSafety-Next`.

| Check | Current result |
|---|---|
| Backend route handlers / method-path operations | 180 / 231 |
| Operations documented in backend `API.md` | 231; generator reported zero undocumented or phantom routes |
| Mobile endpoint map (`EP`) | 156 |
| Explicit `NOT_CONNECTED` operations | 4 |
| Snapshot test file | `tests/api-contracts/backend-routes.snapshot.json` |
| Current test execution | Full mobile suite passed 91/91; endpoint-map contract suite and backend API-doc test pass |

`tests/api-contracts/endpoint-map.test.ts` checks that mapped endpoints exist in
the snapshot, unconnected endpoints exist, route groups are classified, mapped
entries are used, and mobile network requests go through the API client. These
tests passed against the regenerated snapshot. The full mobile suite still has
a known order-dependent organization-applications test failure.

## Architecture and safety contract

- One phone/password identity is used for individual users and organization
  operators. Organization access is a server-verified membership in an approved
  organization; client role strings are not authorization.
- Access tokens are short-lived and refresh tokens rotate. Native requests omit
  cookies. Safety-critical writes use an idempotency key.
- Organization work is a case queue with server-provided actions and a state
  machine, not a dispatch or service-order promise.
- Family APIs include separate opt-in location sharing, alert preferences,
  safe places and foreground-only journeys. Family membership alone grants no
  location access.
- The public emergency directory is website-only by design. It exposes
  admin-verified organization records, not external provider listings or a
  dispatch guarantee.
- Automated voice alerts require the SOS sender's consent and enabled
  preference, a registered trusted recipient's separate opt-in, and a
  configured provider. Calls contain no location or free-text notes.
- SMS, push and in-app notification states must not imply a human saw or accepted
  an alert. HumanSafety does not dispatch emergency services.
- The mobile app uses `src/api/endpoint-map.ts` and typed API services. The
  backend is the source of authorization and data access.
- Peer support uses adult self-attestation, separate peer/location consent,
  coarse location matching, request lifecycle controls, block/report actions
  and Moderator review. Phone numbers appear only after acceptance while both
  users retain peer-support consent.

## Current intentional non-connections

| Method/path | Reason |
|---|---|
| `POST /billing/orders` | Razorpay web checkout, not native store billing |
| `POST /billing/payments/verify` | Razorpay web checkout verification |
| `POST /billing/refund-requests` | No mobile payment-list endpoint to select a payment |
| `POST /public/organization-applications/status` | Public website application workflow |

## Current known gaps

| ID | Status | Finding |
|---|---|---|
| G-01 | Closed in current source | Trusted-contact DTO includes the recipient user ID needed by location-share creation. |
| G-02 | Closed in current source | Incoming emergency list/detail and recipient acknowledgement are connected. |
| G-03 | Closed in current source | Active SOS location updates are supported. |
| G-04 | Closed in current source | Incoming location shares are listed for recipients. |
| G-05 | Open | iOS/APNs token registration is not supported by the current FCM-only path. |
| G-06 | Partial / policy dependent | Mobile supports hosted Razorpay subscriptions only; one-time plans are shown as unavailable. App Store / Play billing and receipt validation are absent. Check store-distribution rules before release. |
| G-07 | Open | No endpoint lists the user's payments for selecting a refund payment. |
| G-08 | Open | Organization team listing exists; mobile invite/role-change/removal operations do not. |
| G-09 | Open | Membership status detail is limited; verify whether the boolean is sufficient for the UX and operations. |
| G-10 | Open | No organization case-summary endpoint; current overview counts are based on bounded case lists. |
| G-11 | Open | No dedicated request-more-information case action is exposed. |
| G-12 | Open | No single-resource GET for check-ins or location shares; detail views use list/navigation data. |
| G-13 | Closed in current source | Android FCM payload uses the configured high-importance channel. |
| G-14 | Open | Consent version is configured in the app; no API serves the active consent text/version. |
| G-15 | Open | Export download returns JSON in the response rather than a signed download URL. |

## Verification still required

- Full backend/mobile suites, both typechecks, full lint, backend production
  build and Android/iOS Expo exports passed. Two backend MongoDB integration
  tests were skipped without `MONGODB_TEST_URI`.
- Exercise auth, emergency recipient access, family consent, offline retries,
  organization roles and privacy boundaries against a dedicated MongoDB test
  database.
- Validate FCM/SMS/provider behavior with owner-controlled sandbox credentials
  and real Android/iOS devices. iOS push remains an implementation gap.
