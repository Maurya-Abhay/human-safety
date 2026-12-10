#!/usr/bin/env bash
# Restores a backup made by backup-db.sh.
#
#   MONGODB_URI=... BACKUP_PASSPHRASE=... ./scripts/restore-db.sh <backup-file> <source-db-name> <target-db-name> [--yes]
#
# SAFE DEFAULT: restore into a NEW database name first (for example humansafety_restore_check), inspect it, and only then
# point the application at it (change MONGODB_DB_NAME) or restore over production. Restoring into an existing database
# that contains data requires --yes and replaces documents with the same _id (--drop is NOT used).
set -euo pipefail

FILE="${1:?backup file}"; SOURCE_DB="${2:?source database name (the one the backup was taken from)}"; TARGET_DB="${3:?target database name}"
: "${MONGODB_URI:?Set MONGODB_URI}"
command -v mongorestore >/dev/null || { echo "mongorestore not found. Install MongoDB Database Tools." >&2; exit 2; }

if [ -f "$FILE.sha256" ]; then ( cd "$(dirname "$FILE")" && sha256sum -c "$(basename "$FILE").sha256" --quiet ) || { echo "Checksum mismatch: the backup is corrupted." >&2; exit 3; }; fi

WORK="$FILE"
if [[ "$FILE" == *.enc ]]; then
  : "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE to decrypt}"
  WORK="$(mktemp)"; trap 'shred -u "$WORK" 2>/dev/null || rm -f "$WORK"' EXIT
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$FILE" -out "$WORK"
fi

if [ "$SOURCE_DB" = "$TARGET_DB" ] && [ "${4:-}" != "--yes" ]; then
  echo "Refusing to restore into the same database name without --yes. Restore to a new name first." >&2; exit 4
fi

mongorestore --uri="$MONGODB_URI" --gzip --archive="$WORK" --nsFrom="${SOURCE_DB}.*" --nsTo="${TARGET_DB}.*" --quiet
echo "Restored into database: $TARGET_DB"
