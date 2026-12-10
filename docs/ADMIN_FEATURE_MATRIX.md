# HumanSafety Admin Feature Matrix

Audit date: 2026-12-06. Status indicates source evidence, not fresh runtime
verification. Existing implementation is a single Admin Console; no replacement
console is proposed.

| Requested area | Status | Evidence / gap |
|---|---|---|
| A. Dashboard overview | Implemented but not verified | Admin dashboard page and role-aware operational metrics/queues are reported in `docs/STATUS.md`; latest role workflows are not freshly tested. |
| B. User management | Implemented but not verified | User list/detail, search, filters, suspend/restore, deletion workflow, device/session metadata and permission-gated relationship summaries exist in the shared resource engine. Exact private family locations/messages are intentionally not exposed. |
| C. Emergency monitoring | Implemented but not verified | Emergency resource/actions and audit mechanisms exist. General views intentionally omit coordinates and free-text notes; verify action permissions, history, recipients and redaction against DB/browser tests. |
| D. Family network management | Not required | No standalone family Admin resource/page by design; permitted relationship metadata is consolidated into User detail. No hidden family tracking should be added. |
| E. Nearby community support | Missing | No community supporter request/matching subsystem found. Organization requests and support tickets are not substitutes. |
| F. Trusted contacts | Not required | No standalone contact resource/page by design; limited contact relationship/consent metadata is shown in permission-gated User detail; contact phone numbers are intentionally omitted. |
| G. Organization management | Implemented but not verified | Application review, organizations, linked operators, organization requests, assignment/priority and status actions are represented in Admin. Full DB and role workflows remain unverified. |
| H. Public directory management | Partially implemented | Public listings come only from admin-verified Organizations. A "Directory reports" resource is available in the Organizations review tabs; no external provider/import tooling is used. |
| I. Notification center | Partially implemented | Notification resources, provider/job health and outbox/webhook paths exist. Voice calls are absent; provider delivery reconciliation and real-provider status need verification. |
| J. Reports and complaints | Partially implemented | Incidents, support/contact submissions and moderation workflows exist. A single consolidated report center and all requested reporting categories are not evidenced. |
| K. Security and audit | Implemented but not verified | Staff roles/permissions, audit logs, security events, MFA, sessions and integration/job status are present. Fresh permission-boundary and audit tests are outstanding. |
| L. Analytics and settings | Partially implemented | Operational dashboard counts, settings and integrations exist. Full usage/trend analytics and complete accessibility review are not evidenced as verified. |
| Permission-checked/audited actions | Implemented but not verified | Resource actions carry permissions, state constraints and audit configuration; direct API authorization and DB-level action tests remain a launch item. |
| Loading/empty/error/accessibility states | Partially implemented | Shared `ResourceView` is used. Status reports remaining Admin accessibility/theme and complete role-workflow verification. |

## Existing Admin architecture

- Pages: `HumanSafety-Next/src/app/(admin)/admin/`
- Shared resource UI: `HumanSafety-Next/src/components/admin/ResourceView.tsx`
- Resource definitions and actions: `HumanSafety-Next/src/server/admin/resources.ts`
- Resource engine: `HumanSafety-Next/src/server/admin/engine.ts`
- API: `/api/v1/admin/resources/*`, `/api/v1/admin/staff/*`,
  `/api/v1/admin/settings/*`, and staff auth routes
- Role inventory in code/docs: Administrator, Support, Organization Reviewer,
  Moderator

## Highest-priority checks

1. Run role-by-role list/detail/action/export authorization tests, including
   direct API calls that bypass hidden navigation.
2. Verify emergency and organization data minimization in responses and UI.
3. Verify every privileged state change writes an audit event and rejects
   invalid state transitions.
4. Complete Admin MFA/action E2E tests and accessibility checks in light/dark
   themes.
5. Decide separately whether the missing community-support and directory
   management products are approved scope.
