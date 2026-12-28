#!/bin/sh
# Makes the three users of the database, with the passwords from .env and the rights from users.sql.
# update.sh and restore.sh call it. Run it yourself after changing a password. Safe to run again.
set -eu
cd "$(dirname "$0")"
database=${1:-ismatimes}

setting() {
  value=$(sed -n "s/^$1=//p" .env | tail -1)
  case $value in
    *[!A-Za-z0-9]* | '') echo "$1 in deploy/.env is missing, or has more than letters and numbers." >&2; return 1 ;;
  esac
  echo "set isma.$2 = '$value';"
}
owner=$(setting DB_OWNER_PASSWORD owner)
web=$(setting DB_WEB_PASSWORD web)
backup=$(setting DB_BACKUP_PASSWORD backup)

{
  printf '%s\n' "$owner" "$web" "$backup"
  cat users.sql
  echo 'revoke connect on database postgres, template1 from public;'
} | docker compose exec -T db psql -U ismatimes -d "$database" -q -v ON_ERROR_STOP=1 --single-transaction -f -
