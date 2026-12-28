#!/bin/sh
# Tests a backup, or puts one back.
#   ./restore.sh list              Shows all backups, here and in the storage
#   ./restore.sh fetch [FILE]      Copies the newest one, or this one, from the storage to this server
#   ./restore.sh test [FILE]       Loads the newest one here, or this one, into a separate database
#   ./restore.sh live FILE         Puts this one live. Asks first, and keeps the present database
set -eu
cd "$(dirname "$0")"
in_db() { docker compose exec -T db "$@"; }
sql() { in_db psql -U ismatimes -d "$1" -qAtc "$2" </dev/null; }
# Only the backup container may read the files, because they hold private data.
files() { docker compose exec -T backup "$@" </dev/null; }

mode=${1:-}
case $mode in list | fetch | test | live) ;; *) sed -n 2,6p "$0"; exit 1 ;; esac
[ "$mode" != live ] || [ -n "${2:-}" ] || { echo "Which one? See ./restore.sh list"; exit 1; }
[ -f .release ] || { echo "First run ./update.sh once, so that the website is on this server."; exit 1; }
RELEASE=$(sed -n 's/^RELEASE=//p' .release)
export RELEASE
docker compose up -d --wait db backup >/dev/null 2>&1

here() { files sh -c 'ls -1 /backups/db/*/*.dump 2>/dev/null' | awk -F/ '{ print $NF, $0 }' | sort | cut -d' ' -f2; }
if [ "$mode" = list ]; then
  echo "On this server:"; here | sed 's|/backups/db/|  |'
  echo "In the storage:"; files backup list | sed 's|^|  |'
  exit 0
fi
if [ "$mode" = fetch ]; then files backup fetch "${2:-}"; exit 0; fi

file=$(here | grep -F "${2:-.dump}" | tail -1)
[ -n "$file" ] || { echo "No such backup on this server. See ./restore.sh list, and ./restore.sh fetch"; exit 1; }
echo "Loading $(basename "$file") into a separate database..."
in_db dropdb -U ismatimes --if-exists ismatimes_restore </dev/null 2>/dev/null
sql postgres 'create database ismatimes_restore' >/dev/null
sql postgres 'revoke all on database ismatimes_restore from public' >/dev/null
files cat "$file" | in_db pg_restore -U ismatimes -d ismatimes_restore --no-owner --no-acl --exit-on-error
for table in articles media users; do
  echo "$table: $(sql ismatimes_restore "select count(*) from $table") in the backup, $(sql ismatimes "select count(*) from $table" 2>/dev/null || echo '?') live"
done
[ "$(sql ismatimes_restore 'select count(*) from articles')" -gt 0 ] || { echo "RESTORE FAILED: no stories"; exit 1; }
# The three users get their rights in this database too. Then an older backup gets the newest tables.
./users.sh ismatimes_restore
ON_DATABASE=ismatimes_restore docker compose run --rm --no-deps migrate node_modules/.bin/payload migrate </dev/null

if [ "$mode" = test ]; then
  sql postgres 'drop database ismatimes_restore' >/dev/null
  echo "RESTORE TEST OK"
  exit 0
fi

printf 'Everything saved after this backup will leave the website. Type yes to go on: '
read -r answer
[ "$answer" = yes ] || exit 1
old=ismatimes_before_$(date +%Y%m%d_%H%M%S)
docker compose stop web backup
sql postgres "alter database ismatimes rename to $old" >/dev/null
sql postgres "revoke connect on database $old from ismatimes_web, ismatimes_backup" >/dev/null
sql postgres 'alter database ismatimes_restore rename to ismatimes' >/dev/null
# A fresh backup first: then the website finds a new note about it, and sends no false alarm.
docker compose up -d --wait --no-build backup
files backup now || echo "Note: the first backup did not work. Look at the lines above."
docker compose up -d --wait --no-build web || { echo "The backup is in place, but the website does not start. Look at: docker compose logs --tail 100 web"; exit 1; }
echo "Done. The website shows the backup. The earlier database is kept as $old."
