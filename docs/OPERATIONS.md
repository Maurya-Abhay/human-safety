
# ⚙️ HumanSafety Operations Guide

This guide covers day-to-day operations, scheduled jobs, database backups, restore drills, monitoring, and incident recovery for HumanSafety.

> [!IMPORTANT]
> HumanSafety is NOT an emergency-dispatch service. Background jobs process notifications, check-ins, escalations, and maintenance tasks. They do not guarantee emergency rescue or dispatch.

## 1. ⏱️ Scheduled Jobs

Scheduled jobs are available through `/api/v1/jobs/*`.

**Authentication:**

```http
Authorization: Bearer $CRON_SECRET
```

Jobs support `GET` and manual `POST` triggers. Each job uses `JobLock` to prevent overlapping execution.

| Job Endpoint | Recommended Schedule | Purpose |
|---|---|---|
| `process-notification-outbox` | Every 1 minute | Process queued notifications |
| `process-device-events` | Every 1 minute | Process crash/fall events |
| `check-in-scheduler` | Every 5 minutes | Process check-ins and reminders |
| `process-emergency-escalations` | Every 5 minutes | Evaluate active emergency escalations |
| `reconcile-payments` | Every 15 minutes | Reconcile payments and subscriptions |
| `expire-sessions-and-tokens` | Hourly | Clean expired sessions and tokens |
| `purge-expired-data` | Daily, 03:00 UTC | Remove expired data |

### Job Monitoring

- Check job execution status in Admin Console.
- Verify `lastFinishedAt` updates regularly.
- Investigate failed or stale jobs.
- Review execution errors and processing delays.
- Configure frequent schedules for safety-related jobs.

**Supported scheduling options:**
- Vercel Cron.
- External cron services.
- GitHub Actions (`.github/workflows/scheduled-jobs.yml`).

## 2. 💾 Backup Strategy

A reliable backup system protects application data, uploaded files, secrets, and source code.

### What to Back Up

| Resource | Backup Method |
|---|---|
| MongoDB Atlas | Continuous Cloud Backup |
| Uploaded Files | Vercel Blob backup |
| Application Secrets | Secure password manager |
| Source Code | Git repository |
| Deployment Workflows | Git repository |

### 2.1 MongoDB Atlas Backup

1. Use a production-supported Atlas tier.
2. Open **Cluster → Backup**.
3. Enable Continuous Cloud Backup.
4. Configure retention.
5. Recommended retention: 30 days.
6. Minimum suggested retention: 7 days.
7. Maintain an independent secondary backup.

### 2.2 Encrypted Database Backup

Requirements:
- MongoDB Database Tools (`mongodump`).
- OpenSSL.
- Access to the production database.

Configure environment variables:

```bash
export MONGODB_URI='your-mongodb-connection-string'
export MONGODB_DB_NAME=humansafety
export BACKUP_PASSPHRASE='your-strong-backup-passphrase'
```

Run the backup:

```bash
npm run backup -- ./backups
```

The backup process generates:
- AES-256 encrypted database archive.
- SHA-256 checksum.
- Backup retention of the latest 14 backups.

**Security:** Never commit database credentials, backup passphrases, or backup archives to Git.

## 3. 🔄 Restore Drills

A backup is not reliable until restoration has been tested.

Perform restore drills:
- Before production launch.
- After major database changes.
- After infrastructure changes.
- Periodically according to the recovery plan.

### Restore Checklist

- [ ] Verify backup integrity.
- [ ] Verify SHA-256 checksum.
- [ ] Confirm encryption credentials.
- [ ] Restore into a separate database.
- [ ] Validate important collections.
- [ ] Check application data consistency.
- [ ] Verify uploaded-file availability.
- [ ] Document restore results.

Never perform a test restore directly over production data.

## 4. ❤️ Health Checks & Monitoring

Monitor the backend health endpoint:

```text
/api/v1/health/ready
```

Configure:

```env
ERROR_WEBHOOK_URL=your-monitoring-webhook
CRON_SECRET=your-secure-cron-secret
```

### Monitor These Services

- Backend availability.
- MongoDB connectivity.
- Upstash Redis availability.
- Authentication failures.
- Notification processing.
- Webhook failures.
- Background job execution.
- Payment reconciliation.
- Backup completion.

## 5. 🚨 Incident Recovery

When a production issue occurs:

1. Identify the affected service.
2. Check application and infrastructure logs.
3. Verify database and Redis connectivity.
4. Inspect scheduled job execution.
5. Check provider and webhook status.
6. Apply the appropriate recovery procedure.
7. Verify service functionality.
8. Document the incident and resolution.

### Safety-Critical Incidents

Prioritize investigation of:

- SOS processing failures.
- Notification delivery delays.
- Check-in scheduling failures.
- Emergency escalation failures.
- Unauthorized data access.
- Location-sharing consent violations.

Never report an emergency notification as successfully delivered or assistance as confirmed without verified evidence.

## 6. 🔐 Operational Security

- Keep all production credentials private.
- Store secrets in secure environment management.
- Rotate compromised credentials immediately.
- Restrict database and administrative access.
- Verify webhook signatures.
- Monitor failed authentication attempts.
- Maintain encrypted off-host backups.
- Keep recovery procedures documented.

Important secrets include:

```env
SESSION_SECRET=
MFA_ENCRYPTION_KEY=
OTP_HASH_SECRET=
CRON_SECRET=
```

Losing `MFA_ENCRYPTION_KEY` can make stored MFA secrets unreadable. Changing `SESSION_SECRET` invalidates active sessions.

## 7. 📋 Operations Checklist

- [ ] Scheduled jobs running successfully.
- [ ] Safety-related jobs executing frequently.
- [ ] MongoDB backups enabled.
- [ ] Secondary encrypted backups available.
- [ ] Restore drill completed.
- [ ] Uploaded files protected.
- [ ] Monitoring and error alerts configured.
- [ ] Production secrets secured.
- [ ] Webhook verification working.
- [ ] Incident recovery procedure documented.

---

**HumanSafety Operations** | Reliability • Security • Privacy • Monitoring

*HumanSafety supports safety communication and coordination. It does not replace official emergency services or guarantee emergency rescue or dispatch.*
