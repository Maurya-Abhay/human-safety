#!/usr/bin/env bash
# Logical MongoDB backup (mongodump), compressed and optionally encrypted. Safe to run from cron / CI / your laptop.
#
#   MONGODB_URI=... MONGODB_DB_NAME=humansafety BACKUP_PASSPHRASE=... ./scripts/backup-db.sh [output-dir]
#
# Needs `mongodump` (MongoDB Database Tools) and, when BACKUP_PASSPHRASE is set, `openssl`.
# The dump contains personal data and tokens: ALWAYS set BACKUP_PASSPHRASE and store the file off-site (not in git).
# Keep the passphrase in a password manager; without it the backup cannot be restored.
set -euo pipefail

: "${MONGODB_URI:?Set MONGODB_URI}"
: "${MONGODB_DB_NAME:?Set MONGODB_DB_NAME}"
OUT_DIR="${1:-./backups}"
KEEP="${BACKUP_KEEP:-14}"                     # how many recent backups to keep in OUT_DIR
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$OUT_DIR"
ARCHIVE="$OUT_DIR/humansafety-${MONGODB_DB_NAME}-${STAMP}.archive.gz"

command -v mongodump >/dev/null || { echo "mongodump not found. Install MongoDB Database Tools." >&2; exit 2; }

# Rate-limit counters are disposable and are rebuilt automatically.
mongodump --uri="$MONGODB_URI" --db="$MONGODB_DB_NAME" --excludeCollection=ratelimitbuckets --gzip --archive="$ARCHIVE" --quiet

if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
  command -v openssl >/dev/null || { echo "openssl not found" >&2; exit 2; }
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -in "$ARCHIVE" -out "$ARCHIVE.enc"
  shred -u "$ARCHIVE" 2>/dev/null || rm -f "$ARCHIVE"
  ARCHIVE="$ARCHIVE.enc"
else
  echo "WARNING: BACKUP_PASSPHRASE is not set; the backup is NOT encrypted." >&2
fi

# integrity record: restore verifies it
( cd "$OUT_DIR" && sha256sum "$(basename "$ARCHIVE")" > "$(basename "$ARCHIVE").sha256" )
echo "Backup written: $ARCHIVE ($(du -h "$ARCHIVE" | cut -f1))"

# retention
ls -1t "$OUT_DIR"/humansafety-"${MONGODB_DB_NAME}"-*.archive.gz* 2>/dev/null | grep -v '\.sha256$' | tail -n +"$((KEEP + 1))" | while read -r old; do rm -f "$old" "$old.sha256"; echo "Pruned $old"; done
