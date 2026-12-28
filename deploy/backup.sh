#!/bin/sh
# Copies the database and all photos. Runs every night in the "backup" container.
#   database -> deploy/backups/db on this server, and a storage bucket that only this container can open
#   photos   -> deploy/backups/media on this server (they already live in photo storage)
# So everything exists in two places that do not depend on each other.
set -eu
umask 077
export RCLONE_CONFIG=
# Two storages with two keys. The website has only the first one.
storage() {
  export "RCLONE_CONFIG_$1_TYPE=s3" "RCLONE_CONFIG_$1_PROVIDER=Other" "RCLONE_CONFIG_$1_NO_CHECK_BUCKET=true" \
    "RCLONE_CONFIG_$1_ENDPOINT=$S3_ENDPOINT" "RCLONE_CONFIG_$1_REGION=$S3_REGION" \
    "RCLONE_CONFIG_$1_ACCESS_KEY_ID=$2" "RCLONE_CONFIG_$1_SECRET_ACCESS_KEY=$3"
}
storage PHOTOS "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY"
storage SAFE "$BACKUP_S3_ACCESS_KEY_ID" "$BACKUP_S3_SECRET_ACCESS_KEY"
photos=photos:$S3_BUCKET
safe=safe:$BACKUP_S3_BUCKET

folder=/backups/db/nightly
mkdir -p "$folder" /backups/media
rm -f /backups/db/*/*.part
# The night before, to see whether the new file is much smaller.
before=$(ls "$folder" | tail -1)
before=$([ -z "$before" ] || stat -c %s "$folder/$before")
name=$(date -u +%Y-%m-%d-%H%M).dump
file=$folder/$name

pg_dump -h db -U ismatimes_backup -d ismatimes -Fc -f "$file.part"
# A dump that cannot be read is no backup.
pg_restore --list "$file.part" | grep -q 'TABLE DATA public articles ' || { echo "BACKUP FAILED: the dump is not complete"; exit 1; }
mv "$file.part" "$file"
rclone copyto "$file" "$safe/nightly/$name"

# Keep 14 days here and 60 days in the storage. The storage refuses to delete younger files (bucket
# lock), so nobody with this key can destroy them. That is not a reason for this script to fail.
find "$folder" -name '*.dump' -mtime +14 -delete
rclone delete "$safe/nightly" --min-age 60d --retries 1 || echo "Note: some old backups could not be deleted yet."

# "copy" never deletes, so a photo deleted by mistake can still be found here.
rclone copy "$photos" /backups/media --exclude 'db-backups/**' --transfers 4

# A small note for the website, which cannot look into the storage of the backups.
printf '{"time":"%s","bytes":%s,"before":%s}\n' \
  "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(stat -c %s "$file")" "${before:-null}" | rclone rcat "$photos/db-backups/newest.json"
echo "BACKUP OK $name: $(du -h "$file" | cut -f1) database, $(find /backups/media -type f | wc -l) photo files"
