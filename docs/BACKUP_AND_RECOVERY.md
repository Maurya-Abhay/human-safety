
# 💾 HumanSafety Backup & Recovery

This guide covers database backups, encrypted storage, restore procedures, and disaster recovery for HumanSafety.

> [!IMPORTANT]
> HumanSafety is NOT an emergency-dispatch service. Backup and recovery systems protect platform data and availability but do not guarantee emergency rescue or dispatch.

## 1. 🗄️ What Must Be Backed Up?

| Resource | Backup Strategy |
|---|---|
| MongoDB Atlas | Continuous Cloud Backup |
| Uploaded Files | Vercel Blob / Configured Storage Backup |
| Application Secrets | Secure Password Manager |
| Source Code | Git Repository |
| Deployment Configuration | Version-controlled configuration without secrets |

## 2. ☁️ MongoDB Atlas Backup

Recommended production configuration:

1. Use a production-supported Atlas cluster.
2. Open **Cluster → Backup**.
3. Enable Continuous Cloud Backup.
4. Configure retention:
   - Minimum: 7 days.
   - Recommended: 30 days.
5. Maintain an independent encrypted backup outside Atlas.
6. Restrict backup access to authorized administrators.

## 3. 🔐 Encrypted Database Backup

Requirements:
- MongoDB Database Tools (`mongodump`).
- OpenSSL.
- Database access credentials.

Configure environment variables:

```bash
export MONGODB_URI='your-mongodb-connection-string'
export MONGODB_DB_NAME=humansafety
export BACKUP_PASSPHRASE='your-strong-backup-passphrase'
```

Run:

```bash
npm run backup -- ./backups
```

The configured backup process generates:

- AES-256 encrypted database archive.
- SHA-256 checksum.
- Retention of the latest 14 backups.

Keep backup archives and encryption credentials separate.

## 4. 🔄 Restore Procedure

Before restoring:

1. Identify the required backup.
2. Verify its SHA-256 checksum.
3. Confirm the backup passphrase.
4. Prepare a separate recovery database.
5. Restore and validate the data.
6. Verify application compatibility.

Example MongoDB archive restoration:

```bash
mongorestore \
  --uri="$RECOVERY_MONGODB_URI" \
  --archive=./backups/backup.archive \
  --gzip
```

Use this command only after decrypting the archive using the matching backup procedure. Adjust archive paths and options to the actual backup format.

**Never test restoration directly against production data.**

## 5. 🚨 Disaster Recovery

| Incident | Recovery Action |
|---|---|
| Database failure | Restore verified database backup |
| Accidental data deletion | Use Atlas point-in-time recovery |
| Credential compromise | Rotate credentials and review access logs |
| Secret exposure | Revoke and rotate affected secrets |
| Application failure | Roll back to a compatible deployment |
| File storage loss | Restore available storage backups |

## 6. 🔐 Secret Recovery

Important secrets include:

```env
SESSION_SECRET=
MFA_ENCRYPTION_KEY=
OTP_HASH_SECRET=
CRON_SECRET=
MONGODB_URI=
```

- Store secrets in a secure password manager.
- Maintain a protected recovery copy.
- Never commit secrets to Git.
- Rotate compromised credentials immediately.
- Document key rotation impact.

**Important:** Losing `MFA_ENCRYPTION_KEY` makes previously encrypted MFA secrets unreadable. Changing `SESSION_SECRET` invalidates active sessions.

## 7. 📊 Backup Monitoring

Monitor:

- Backup completion status.
- Backup archive integrity.
- Checksum verification.
- Storage availability.
- Database connectivity.
- Backup retention.
- Restore test results.

Health endpoint:

```text
/api/v1/health/ready
```

## 8. 🧪 Recovery Testing Checklist

- [ ] Atlas backups enabled.
- [ ] Encrypted secondary backups available.
- [ ] Backup checksum verified.
- [ ] Encryption credentials securely stored.
- [ ] Uploaded files protected.
- [ ] Restore tested in a separate database.
- [ ] Important collections validated.
- [ ] Application compatibility checked.
- [ ] Recovery procedure documented.
- [ ] Backup access permissions reviewed.

## 9. 🎯 Recovery Principles

1. Protect user and emergency-related records.
2. Keep encrypted backups independent.
3. Restrict access to recovery credentials.
4. Test restoration regularly.
5. Preserve data integrity during recovery.
6. Document recovery actions.
7. Never claim recovery is complete before verification.

---

**HumanSafety Backup & Recovery** ❤️

*Data Protection • Backup Integrity • Disaster Recovery • Reliability*

*HumanSafety supports safety communication and coordination. It does not replace official emergency services or guarantee emergency rescue.*
