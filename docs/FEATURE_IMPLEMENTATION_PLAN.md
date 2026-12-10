# HumanSafety Feature Implementation Plan

Status: Stage 0 audit and Stage 1 contract reconciliation are complete. The approved feature work is implemented in source; database/provider, full-suite, and device-verification blockers remain release work.

| Order | Work package | Exit evidence | Dependency |
|---|---|---|---|
| 0 | Audit and scope reconciliation | Audit presented; product owner confirms whether Expo mobile is in scope and resolves conflicting requirements | None |
| 1 | Contract and baseline verification | Regenerated route snapshot matches backend source and `API.md`; mobile API audit reconciled; fresh typecheck/lint/unit/build results recorded | Stage 0 approval; dependencies available |
| 2 | Backend reliability baseline | Run available backend unit tests and MongoDB integration tests on a dedicated test DB; close the highest-priority auth, emergency, privacy, outbox and authorization gaps from `STATUS.md` | Stage 1 |
| 3 | SOS/countdown/emergency-share verification | Typecheck, lint, focused unit tests, production build and migration/index verification pass; real SMS/link/browser/device verification recorded where credentials/devices exist | Stage 1 |
| 4 | Admin verification | Role/permission matrix and operational queues exercised against real seeded test data; audit behavior, privacy redaction, accessibility and admin actions verified | Stage 1-2 |
| 5 | Mobile verification | Mobile verify script, route-contract tests, integration tests and Android/iOS bundle checks run; safety features checked on physical devices; iOS push gap either closed or explicitly scoped out | Stage 1-3 |
| 6 | Public website verification | Route/link/form checks, responsive/accessibility pass, organization application/status workflow and safety disclaimers verified; verify the new directory with configured DB/rate-limit services | Stage 1 |
| 7 | Approved product gaps | Adult self-attested peer support and explicitly opt-in voice alerts are implemented in source; family safety and the admin-verified directory are also implemented | Product choices confirmed |
| 8 | Deployment readiness | Provider sandbox evidence, Atlas/Upstash/Vercel preview migration and cron checks, load measurements, legal review and owner deployment checklist | Stages 2-7 |
| 9 | Final documentation/delivery | Refresh `STATUS.md`, handoff and approved coverage docs from actual evidence; prepare a ZIP only after the user explicitly approves packaging | Stage 8 |

## Stage 1: baseline and contract reconciliation

1. Resolved the product-scope conflict by updating `docs/REQUIREMENTS.md` to describe the existing Expo app with User / Family and Organization Staff workspaces.
2. Regenerated `HumanSafety-Mobile/tests/api-contracts/backend-routes.snapshot.json` from current backend source; output is 180 routes / 231 methods, with no `API.md` mismatches.
3. Reconciled `HumanSafety-Mobile/docs/API_AUDIT.md` with the 156-entry endpoint map, four `NOT_CONNECTED` entries, and regenerated route snapshot.
4. Backend typecheck/build and all 213 runnable tests passed (2 DB integration tests skipped); both typechecks pass, mobile full suite passes 91/91, lint has no errors, and Android/iOS Expo exports succeeded.
5. Remaining verification blockers are recorded in the handoff: database/provider/device checks and dependency advisories. Feature implementation has proceeded in parallel at the user's request.

## Confirmed product decisions and implementation progress

- Peer support is adults-only with self-attestation; no age verification is claimed.
- The public emergency directory uses admin-verified organization records only; no external listing provider or unverified listings are used.
- Family location, check-in alerts, safe places and journeys require explicit consent/recipient selection. Journey tracking is foreground-only; no background location is requested.
- The public directory now has nearby/type filters, call controls, an OpenStreetMap map embed, issue reports and an Admin review queue. The page builds and returns HTTP 200; live API behavior could not be verified because the local production server has no configured Upstash/DB services, and the directory endpoint fails closed without rate-limit configuration.
- The current route snapshot matches `API.md` at 180 handlers / 231 operations. Peer-support endpoints are connected to typed mobile contracts and services.
- Adult self-attested peer-support matching, Moderator report review, and consent-gated Twilio voice alerts are implemented in source. Owner-controlled database, Twilio, Redis, Android and iOS resources are still required for end-to-end verification.

Do not mark features launch-ready until the relevant database, provider, accessibility, device and deployment evidence exists.
