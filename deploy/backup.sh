#!/bin/sh
# Copies the database and the photos. Runs by itself in the "backup" container.
#   backup hourly    the database, every hour. Kept for 48 hours
#   backup nightly   the database and all photos. Kept for 14 days here and 60 days in the storage
#   backup now       the database, before an update. Kept like a nightly one
#   backup list      shows the databases in the storage
#   backup fetch [FILE]   copies the newest one, or this one, from the storage to this server
# The database goes to deploy/backups/db on this server, and into a storage bucket that only this
# container can open. The photos go to deploy/backups/media (they already live in photo storage).
# So everything exists in two places that do not depend on each other.
set -eu
umask 077
kind=${1:-}
case $kind in
  hourly) folder=hourly minutes=2880 storage_age=48h ;;
  nightly | now) folder=nightly minutes=20160 storage_age=60d ;;
  list | fetch) ;;
  *) sed -n 2,7p "$0"; exit 1 ;;
esac
mkdir -p /backups/db/hourly /backups/db/nightly /backups/media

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

in_storage() { rclone lsf "$safe" --recursive --files-only --include '*.dump' | awk -F/ '{ print $NF, $0 }' | sort | cut -d' ' -f2; }
if [ "$kind" = list ]; then in_storage; exit 0; fi
if [ "$kind" = fetch ]; then
  file=$(in_storage | grep -F "${2:-.dump}" | tail -1)
  [ -n "$file" ] || { echo "There is no such backup in the storage."; exit 1; }
  rclone copyto "$safe/$file" "/backups/db/$file"
  echo "Copied $file from the storage to this server."
  exit 0
fi

# Two backups never run at once. An hourly one may be left out, the others wait for their turn.
exec 9>/backups/.lock
if [ "$kind" = hourly ]; then
  flock -n 9 || { echo "BACKUP LEFT OUT: another one is still running"; exit 0; }
else
  flock 9
fi

# A new, empty server must not put an empty database on top of the good backups.
stories=$(psql -h db -U ismatimes_backup -d ismatimes -qAtc 'select count(*) from articles')
[ "$stories" -gt 0 ] || { echo "BACKUP LEFT OUT: there is no story yet"; exit 0; }

rm -f /backups/db/*/*.part
# The newest nightly file before this one, to see whether the new file is much smaller.
before=$(ls /backups/db/nightly | tail -1)
before=$([ -z "$before" ] || stat -c %s "/backups/db/nightly/$before")
name=$(date -u +%Y-%m-%d-%H%M%S).dump
file=/backups/db/$folder/$name

pg_dump -h db -U ismatimes_backup -d ismatimes -Fc -f "$file.part"
# A dump that cannot be read is no backup.
pg_restore --list "$file.part" | grep -q 'TABLE DATA public articles ' || { echo "BACKUP FAILED: the dump is not complete"; exit 1; }
mv "$file.part" "$file"
rclone copyto "$file" "$safe/$folder/$name"

# "copy" never deletes, so a photo deleted by mistake can still be found here.
# On a new server the photos count from its first backup.
[ -f /backups/.photos ] || touch /backups/.photos
if [ "$kind" = nightly ]; then
  rclone copy "$photos" /backups/media --exclude 'db-backups/**' --transfers 4
  touch /backups/.photos
fi

# A small note for the website, which cannot look into the storage of the backups.
printf '{"time":"%s","bytes":%s,"before":%s,"photos":"%s"}\n' \
  "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(stat -c %s "$file")" "${before:-null}" \
  "$(date -u -r /backups/.photos +%Y-%m-%dT%H:%M:%SZ)" | rclone rcat "$photos/db-backups/newest.json"

# Cleaning up comes last. The storage refuses to delete younger files (bucket lock), so nobody with this key can destroy
# them. That is not a reason for this script to fail.
find "/backups/db/$folder" -name '*.dump' -mmin "+$minutes" -delete
rclone delete "$safe/$folder" --min-age "$storage_age" --retries 1 --low-level-retries 1 || echo "Note: some old backups could not be deleted yet."
echo "BACKUP OK $kind $name: $(du -h "$file" | cut -f1) database, $(find /backups/media -type f | wc -l) photo files"
