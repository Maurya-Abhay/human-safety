# Backup and recovery

A backup that has never been restored is a hope, not a backup. Do the restore drill (§4) once before launch and after
every major change.

## What must be protected

| Data | Where | Backup |
|---|---|---|
| Database (users, SOS history, contacts, billing) | MongoDB Atlas | §1 and §2 |
| Uploaded files (documents, photos) | Vercel Blob | §3 |
| Secrets (`SESSION_SECRET`, `MFA_ENCRYPTION_KEY`, `OTP_HASH_SECRET`, provider keys) | Vercel env | Password manager + printed copy of the recovery steps. **Losing `MFA_ENCRYPTION_KEY` makes stored MFA secrets unreadable; changing `SESSION_SECRET` signs everybody out.** |
| Source code | Git | Remote repository |

## 1. Primary: Atlas Continuous Cloud Backup (recommended)

1. Use a dedicated tier (M10 or higher). The free M0/Flex tiers are not suitable for production data.
2. Atlas → Cluster → **Backup** → enable *Continuous Cloud Backup* (point-in-time restore). Set the retention you need
   (7 days minimum; 30 recommended).
3. Add a second copy of the data under your control (§2) so a compromised Atlas account does not take the backups with it.

## 2. Secondary: encrypted dump you control

```bash
# needs MongoDB Database Tools (mongodump) and openssl
export MONGODB_URI='mongodb+srv://...'          # a user with the "backup" role is enough
export MONGODB_DB_NAME=humansafety
export BACKUP_PASSPHRASE='long random passphrase kept in a password manager'
npm run backup -- ./backups                     # humansafety-<db>-<UTC time>.archive.gz.enc + .sha256, keeps the last 14
```

The file contains personal data: it is AES-256 encrypted with your passphrase, has a checksum, and must be copied
**off the database provider and off your laptop** (for example an encrypted bucket with versioning). Do not commit it.
Schedule it (daily is a good start) from a machine or CI runner that has the tools; GitHub Actions example:

```yaml
- run: sudo apt-get update && sudo apt-get install -y mongodb-database-tools   # or download from mongodb.com/tools
- run: ./scripts/backup-db.sh ./backups
  working-directory: HumanSafety-Next
  env: { MONGODB_URI: "${{ secrets.BACKUP_MONGODB_URI }}", MONGODB_DB_NAME: humansafety, BACKUP_PASSPHRASE: "${{ secrets.BACKUP_PASSPHRASE }}" }
# then upload ./backups to your own storage; do NOT use public build artifacts for a database dump
```

## 3. Uploaded files

Vercel Blob has no point-in-time restore. Periodically list and copy the store to a second bucket (for example a weekly
`rclone`/S3 sync job), or accept that uploads are re-uploadable and document that decision.

## 4. Restore drill (do this once now)

```bash
export MONGODB_URI='mongodb+srv://...'               # a scratch cluster or the same cluster
export BACKUP_PASSPHRASE='...'
npm run restore -- ./backups/humansafety-humansafety-<time>.archive.gz.enc humansafety humansafety_restore_check
```

The script verifies the checksum, decrypts, and restores into the **new** database name. It refuses to restore over the
source name unless you add `--yes`. Then check counts (for example `npm run doctor` against that database) and open the
app against it (`MONGODB_DB_NAME=humansafety_restore_check`). Tested during the 2026-12 hardening: 64 collections,
all documents and indexes identical after restore; wrong passphrase and a corrupted file are rejected.

## 5. Disaster scenarios

| Situation | Do this |
|---|---|
| Data deleted or corrupted by a bug | Atlas point-in-time restore into a **new** cluster, compare, then switch `MONGODB_URI` (or copy back the affected collections). Do not restore over production blindly. |
| Atlas outage | Public pages still load (static); sign-in and SOS API do not. The mobile app queues SOS locally and retries. Status: the outage page of your Atlas region; consider a multi-region cluster later. |
| Database credentials leaked | Atlas → rotate the DB user password → update `MONGODB_URI` in Vercel → redeploy. Check Atlas access logs. |
| `SESSION_SECRET` leaked | Rotate it and redeploy: all sessions end, users sign in again. |
| `MFA_ENCRYPTION_KEY` leaked | Treat all MFA secrets as exposed: rotate the key, force admins and users to re-enrol MFA. |
| Provider down (Twilio/FCM/Resend) | The notification outbox retries; delivery states in the app stay truthful. Switch provider keys in env and redeploy if the outage is long. |
| Bad deploy | Vercel → Deployments → *Promote* the previous deployment (instant rollback). |
| Scheduled jobs silently stopped | `npm run doctor -- --url https://your-domain` lists stale jobs. Fix the scheduler (DEPLOYMENT.md §3). |

## 6. Monitoring checklist

- Uptime monitor (UptimeRobot, Better Stack, ...) on `GET /api/v1/health/ready` every minute; alert on non-200.
- `ERROR_WEBHOOK_URL` set (alerts on API 5xx, database outage, failed jobs, index failures).
- Atlas alerts: connections, replication lag, disk, and *backup failed*.
- Vercel: enable log drain or review `"level":"error"` weekly.
- Check the Admin Console job status page after every deploy.
