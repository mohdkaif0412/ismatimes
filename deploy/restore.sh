#!/bin/sh
# Tests a backup, or puts one back.
#   ./restore.sh test              Loads the newest backup into a separate database and checks it
#   ./restore.sh live FILE.dump    Puts this backup live. Asks first, and keeps the present database
set -eu
cd "$(dirname "$0")"
in_db() { docker compose exec -T db "$@"; }
sql() { in_db psql -U ismatimes -d "$1" -qAtc "$2" </dev/null; }
# Only the backup container may read the files, because they hold private data.
files() { docker compose exec -T backup "$@" </dev/null; }

mode=${1:-}
case $mode in test | live) ;; *) sed -n 2,4p "$0"; exit 1 ;; esac
docker compose up -d --wait db backup >/dev/null 2>&1
file=$(basename "${2:-$(files sh -c 'ls -1 /backups/db/*.dump' | tail -1)}")
files test -f "/backups/db/$file" || { echo "No such backup. These exist:"; files ls -1 /backups/db; exit 1; }

echo "Loading $file into a separate database..."
in_db dropdb -U ismatimes --if-exists ismatimes_restore </dev/null 2>/dev/null
sql postgres 'create database ismatimes_restore' >/dev/null
sql postgres 'revoke all on database ismatimes_restore from public' >/dev/null
files cat "/backups/db/$file" | in_db pg_restore -U ismatimes -d ismatimes_restore --no-owner --no-acl --exit-on-error
for table in articles media users; do
  echo "$table: $(sql ismatimes_restore "select count(*) from $table") in the backup, $(sql ismatimes "select count(*) from $table" 2>/dev/null || echo '?') live"
done
[ "$(sql ismatimes_restore 'select count(*) from articles')" -gt 0 ] || { echo "RESTORE FAILED: no stories"; exit 1; }

if [ "$mode" = test ]; then
  sql postgres 'drop database ismatimes_restore' >/dev/null
  echo "RESTORE TEST OK"
  exit 0
fi

# The three users get their rights in this database too.
./users.sh ismatimes_restore

printf 'Everything saved after this backup will leave the website. Type yes to go on: '
read -r answer
[ "$answer" = yes ] || exit 1
old=ismatimes_before_$(date +%Y%m%d_%H%M)
docker compose stop web backup
sql postgres "alter database ismatimes rename to $old" >/dev/null
sql postgres "revoke connect on database $old from ismatimes_web, ismatimes_backup" >/dev/null
sql postgres 'alter database ismatimes_restore rename to ismatimes' >/dev/null
docker compose up -d web backup
echo "Done. The earlier database is kept as $old."
