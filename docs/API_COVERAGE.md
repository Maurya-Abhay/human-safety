# HumanSafety API Coverage

Audit date: 2026-12-06. This is a source inventory, not a live API execution.

## Contract and counts

| Evidence | Observed |
|---|---|
| Backend route handlers under `HumanSafety-Next/src/app/api/v1/` | 180 `route.ts` files in the current workspace |
| Backend contract stated in `docs/STATUS.md` | 180 handlers / 231 method-path operations |
| Regenerated mobile snapshot `tests/api-contracts/backend-routes.snapshot.json` | 180 handlers / 231 method-path operations |
| Mobile typed endpoint map `src/api/endpoint-map.ts` | 156 mapped entries (`EP`) |
| Mobile explicit `NOT_CONNECTED` map | 4 entries in current source |
| Backend documentation | `docs/API.md`; generator and sync test exist |

The snapshot was regenerated from current source and reports no
documented/implemented route mismatch. The full backend and mobile test suites
pass, including the endpoint-map and API-doc contract tests. Historical counts
in earlier versions of `HumanSafety-Mobile/docs/API_AUDIT.md` are superseded.

## Backend domains and client mapping

| Domain | Backend surface | Client/use evidenced | Status |
|---|---|---|---|
| User authentication/session | `/auth/login`, `/auth/register`, `/auth/otp/*`, `/auth/password/*`, `/auth/token/refresh`, `/auth/session`, `/devices/*` | Mobile auth/session/device services; staff auth is separate | Implemented but not verified |
| Staff authentication | `/auth/admin/*`, `/auth/mfa/*`, `/admin/profile/*`, `/admin/staff/*` | Admin Console | Implemented but not verified |
| User/profile/privacy | `/profile`, `/profile/email/*`, `/profile/emergency-details`, `/privacy/consents`, `/privacy/requests/*`, `/profile/entitlements` | Mobile settings/profile/privacy | Implemented but not verified |
| Families | `/families/*`, `/families/invitations/*`, family location, alerts, safe places and journeys | Mobile family screens | Implemented in source; consent, recipient access, DB retention and device behavior still need integration verification |
| Trusted contacts | `/trusted-contacts/*` | Mobile trusted-contact screens; separately summarized in permitted Admin user detail | Implemented but not verified |
| Emergencies/SOS | `/emergencies/*`, `/emergencies/incoming/*`, `/sos-preferences`, `/device-events/*` | Mobile SOS, incoming alert, detection and confirmation screens | Implemented but latest changes are not verified |
| Location sharing | `/location-shares/*` | Mobile location sharing; contacts must satisfy backend authorization | Implemented but not verified |
| Check-ins | `/check-ins/*` | Mobile check-in screens and scheduled job | Implemented but not verified |
| Organizations and requests | `/organizations/*`, `/organization-requests/*`, `/org/*`, `/org/applications/*` | Mobile user and organization workspaces; public application/status flow | Implemented but not verified |
| Notifications | `/notifications/*`, `/notification-preferences`, `/admin/notifications/*`, `/webhooks/{email,sms}/*` | Mobile inbox/preferences; Admin notification resources | Partially implemented; provider receipt remains external |
| Billing | `/billing/*`, `/webhooks/razorpay`, `/jobs/reconcile-payments` | Mobile VIP status/hosted subscription; Admin plans/payments/refunds | Partially implemented; no store receipt verification |
| Support/incidents | `/support/tickets/*`, `/incidents/*`, `/public/contact` | Mobile support/incident and public contact forms; Admin resources | Implemented but not verified |
| Peer support | `/peer-support/*` | Mobile opt-in, coarse matching, requests, consent-gated phone reveal, blocks and reports; Moderator review queue | Implemented in source; DB/device verification remains |
| AI | `/ai/*` | Mobile assistant | Implemented but provider and safety behavior need verification |
| Admin resources/settings | `/admin/resources/*`, `/admin/settings/*`, `/admin/attachments/*`, `/admin/support/*` | Shared Admin resource engine and managers | Implemented but not verified |
| Health/jobs | `/health/*`, `/jobs/*` | Operations/Vercel; not mobile | Implemented but deployment not verified |
| Public website | `/public/config`, `/public/faq`, `/public/pricing`, `/public/organization-applications/*`, `/public/emergency/*`, `/public/emergency-directory*` | Website, emergency-share page and admin-verified directory | Directory routes and page implemented; DB/rate-limit-backed runtime behavior remains unverified |

## Mobile route-map checks

`HumanSafety-Mobile/tests/api-contracts/endpoint-map.test.ts` is designed to
check mapped methods/paths, non-connected endpoints, disallowed route classes,
unused map entries, org scoping and direct network-call rules against the
checked-in snapshot. It does not by itself prove the snapshot matches today's
backend source. The checked-in test also enumerates `NOT_CONNECTED`; current
source contains four entries:

| Method/path | Current reason |
|---|---|
| `POST /billing/orders` | Razorpay web checkout; no Apple/Google receipt flow |
| `POST /billing/payments/verify` | Razorpay web checkout verification |
| `POST /billing/refund-requests` | Payment listing needed to select the payment is absent |
| `POST /public/organization-applications/status` | Public website workflow, not a mobile app operation |

The older `docs/API_AUDIT.md` includes a larger historical gap list and a
different route count. Reconcile it before relying on its gap IDs. Known
documented platform limitation: iOS/APNs token registration is not implemented
in the current FCM-only mobile flow.

## Master-request capabilities without an evidenced API

| Requested capability | Audit status | Notes |
|---|---|---|
| Public emergency directory | Implemented with approved source | Public search is limited to HumanSafety admin-verified organization records; no external listing provider is used. |
| Public map, call controls, source attribution and incorrect-listing reports | Implemented but not runtime-verified | Map embeds OpenStreetMap with attribution; listing reports enter the Admin organization-review queue. |
| Nearby peer-supporter opt-in, availability/matching, block/report and cancellation | Implemented in source | Adults self-attest; matching uses rounded coordinates and distance bands; phone disclosure requires an accepted, unblocked connection and both users' current consent. |
| Family location sharing, family check-ins, safe places and journeys | Implemented in source | Family-specific APIs and mobile screens exist; consent and DB integration still need verification |
| Consent-gated voice alerts | Implemented in source; provider delivery unverified | Twilio voice is opt-in by sender and registered recipient, with queued-call cancellation on consent withdrawal; no location or note is spoken |
| Native Apple/Google store-purchase verification | Missing | Razorpay checkout is present; store receipt verification is not |

## Verification still required

- MongoDB integration tests are skipped unless a dedicated
  `MONGODB_TEST_URI` is configured; run them against a disposable test DB.
- Verify peer-support behavior and privacy export/deletion with MongoDB and
  check provider delivery/webhooks only with owner-controlled sandbox accounts.
- Validate provider delivery/webhooks and deployment jobs only with configured
  owner-controlled sandbox accounts.
