
# 📚 HumanSafety Documentation

Welcome to the official engineering, development, security, and operations documentation for **HumanSafety**.

> [!IMPORTANT]
> HumanSafety is a personal-safety and coordination platform, NOT an emergency-dispatch service. Alerts, notifications, and organization directory listings do not guarantee emergency response or rescue.

## 🚀 Start Here

Follow this documentation order when setting up, developing, or deploying HumanSafety.

1. [🏗️ Architecture](ARCHITECTURE.md) — System design, applications, APIs, database, and data flows.
2. [🚀 Deployment](DEPLOYMENT.md) — Environment configuration, database setup, scheduled jobs, and production deployment.
3. [🔌 API Reference](API.md) — REST endpoints, authentication, request formats, and error responses.
4. [💾 Backup & Recovery](BACKUP_AND_RECOVERY.md) — Database backups, restore drills, and disaster recovery.
5. [🔐 Security](SECURITY.md) — Authentication, authorization, privacy, consent, and secret management.

## 📖 Core Documentation

| Document | Description |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture and application workflows |
| [API.md](API.md) | Generated backend API documentation |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Production setup and deployment instructions |
| [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) | Backup strategy and recovery procedures |
| [SECURITY.md](SECURITY.md) | Security controls and privacy requirements |

## 🔍 Audits & Feature Documentation

These documents describe implementation status, feature coverage, audits, and development planning.

- [📊 Project Status](STATUS.md) — Implementation status and release blockers.
- [🗺️ Feature Implementation Plan](FEATURE_IMPLEMENTATION_PLAN.md) — Development phases and verification plan.
- [🔎 Project Audit](PROJECT_AUDIT.md) — Repository audit findings.
- [🔌 API Coverage](API_COVERAGE.md) — Backend route coverage and client integration.
- [📱 Mobile API Audit](../HumanSafety-Mobile/docs/API_AUDIT.md) — Mobile API compatibility and known gaps.
- [🖥️ Admin Feature Matrix](ADMIN_FEATURE_MATRIX.md) — Admin features and permission coverage.
- [📲 Mobile Feature Matrix](MOBILE_FEATURE_MATRIX.md) — Mobile functionality and device requirements.
- [🌐 Public Website Feature Matrix](PUBLIC_WEBSITE_FEATURE_MATRIX.md) — Website routes and public directory features.

## ⚙️ Common Development Commands

### Backend & Website

Run from `HumanSafety-Next`:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run docs:api
```

### Mobile Application

Run from `HumanSafety-Mobile`:

```bash
npm run verify
npm run bundle:android
npm run bundle:ios
```

## 🛡️ Engineering Principles

- Backend is the single source of truth.
- All clients use supported `/api/v1` endpoints.
- Authorization is enforced server-side.
- Safety-critical operations use idempotency.
- Protected actions require explicit consent.
- Sensitive information follows privacy-first principles.
- Production changes require testing and verification.
- Emergency notifications never imply guaranteed rescue.

## 📌 Documentation Maintenance

- Keep documentation aligned with actual backend behavior.
- Update API documentation when routes change.
- Document security and privacy changes.
- Keep implementation matrices updated.
- Verify internal links before merging changes.
- Never document unsupported features as completed.

---

**HumanSafety Documentation** ❤️

*Engineering • Architecture • Security • Operations • Development*

**One Platform. Multiple Clients. Privacy-First Safety Coordination.**
