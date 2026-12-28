#!/bin/sh
# Copies the database and all photos. Runs every night in the "backup" container.
#   database -> deploy/backups/db on this server, and the folder db-backups in photo storage
#   photos   -> deploy/backups/media on this server (they already live in photo storage)
# So everything exists in two places that do not depend on each other.
set -eu
umask 077
export RCLONE_CONFIG=
mkdir -p /backups/db /backups/media
day=$(date +%Y-%m-%d-%H%M)
file=/backups/db/$day.dump

pg_dump -h db -U ismatimes_backup -d ismatimes -Fc -f "$file.part"
# A dump that cannot be read is no backup.
pg_restore --list "$file.part" | grep -q 'TABLE DATA public articles ' || { echo "BACKUP FAILED: the dump is not complete"; exit 1; }
mv "$file.part" "$file"

export RCLONE_CONFIG_STORE_TYPE=s3 RCLONE_CONFIG_STORE_PROVIDER=Other \
  RCLONE_CONFIG_STORE_ENDPOINT="$S3_ENDPOINT" RCLONE_CONFIG_STORE_REGION="$S3_REGION" \
  RCLONE_CONFIG_STORE_ACCESS_KEY_ID="$S3_ACCESS_KEY_ID" \
  RCLONE_CONFIG_STORE_SECRET_ACCESS_KEY="$S3_SECRET_ACCESS_KEY" \
  RCLONE_CONFIG_STORE_NO_CHECK_BUCKET=true
rclone copyto "$file" "store:$S3_BUCKET/db-backups/$day.dump"
# "copy" never deletes, so a photo deleted by mistake can still be found here.
rclone copy "store:$S3_BUCKET" /backups/media --exclude 'db-backups/**' --transfers 4

# Keep 14 days here and 60 days in photo storage.
find /backups/db -name '*.dump' -mtime +14 -delete
rclone delete "store:$S3_BUCKET/db-backups" --min-age 60d
echo "BACKUP OK $day: $(du -h "$file" | cut -f1) database, $(find /backups/media -type f | wc -l) photo files"
