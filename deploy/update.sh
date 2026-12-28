#!/bin/sh
# Puts the newest version of the code live. Also used for the very first start.
# .release holds the version that is online and healthy, .release-before the healthy one before it.
# Both are written only after the new version has proved that it works.
set -eu
cd "$(dirname "$0")"

saved() { sed -n 's/^RELEASE=//p' "$1" 2>/dev/null || true; }
write() { echo "RELEASE=$1" >"$2.new" && mv "$2.new" "$2"; }
# Starts one version, and is content only when it answers and finds its database.
start() {
  RELEASE=$1 docker compose up -d --wait --wait-timeout 180 --no-build web &&
    RELEASE=$1 docker compose up -d --no-build
}
# A changed Caddyfile counts at once, without closing a connection. A broken one is refused, and the
# old rules stay.
renew_caddy() {
  docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 ||
    echo "Note: the web server in front kept its old rules. Look at: docker compose logs --tail 20 caddy"
}

# Runs at every end. If the update did not finish, the last good version must be online.
ending() {
  code=$?
  trap - EXIT
  [ "$finished" = no ] || exit "$code"
  [ "$code" != 0 ] || code=1
  echo
  if [ -z "$good" ]; then
    echo "THE FIRST START FAILED. Version $RELEASE is not online, and there is no earlier one."
    echo "The reason: docker compose logs --tail 100 web"
    exit "$code"
  fi
  # The same version was built again: its earlier image gets its name back.
  [ "$good" != "$RELEASE" ] || docker tag "ismatimes-web:$good-kept" "ismatimes-web:$good" || true
  if [ "$switched" = no ]; then
    echo "THE UPDATE FAILED before anything was switched. Version $good is still online."
    exit "$code"
  fi
  echo "Version $RELEASE does not work. Its last lines:"
  docker compose logs --tail 30 web || true
  echo "Starting the last good version $good again..."
  if start "$good"; then
    echo "THE UPDATE FAILED. The last good version $good is online again and healthy."
  else
    echo "THE UPDATE FAILED, AND VERSION $good DOES NOT WORK EITHER. The website may be down."
    echo "Look at: docker compose ps, and docker compose logs --tail 100"
  fi
  exit "$code"
}

# The whole script is read before it starts, because "git pull" may change this file.
main() {
  [ -f .env ] || { echo "First copy env.example to .env here and fill it in."; exit 1; }
  git pull --ff-only
  RELEASE=$(git rev-parse --short HEAD)
  export RELEASE
  good=$(saved .release)
  switched=no
  finished=no
  trap ending EXIT
  trap 'exit 130' INT TERM HUP

  # Building the same version again would take the name away from the image that works.
  [ "$good" != "$RELEASE" ] || docker tag "ismatimes-web:$good" "ismatimes-web:$good-kept" || true
  echo "Building version $RELEASE. The present version stays online meanwhile..."
  docker compose build web backup
  docker compose up -d --wait db
  ./users.sh
  if [ -n "$good" ]; then
    echo "Saving a backup first..."
    docker compose up -d backup
    docker compose exec -T backup backup now
  fi
  echo "Updating the database..."
  docker compose run --rm --no-deps migrate node_modules/.bin/payload migrate
  docker compose run --rm --no-deps migrate node_modules/.bin/payload run src/seed.ts

  switched=yes
  start "$RELEASE"
  if [ -n "$good" ] && [ "$good" != "$RELEASE" ]; then write "$good" .release-before; fi
  write "$RELEASE" .release
  finished=yes
  renew_caddy
  # From now on the master account of the database works only inside its own container.
  docker compose exec -T db psql -U ismatimes -d postgres -qc 'alter role ismatimes password null'

  # Keep only this version and the one before it, so the disk does not fill up.
  before=$(saved .release-before)
  docker images ismatimes-web --format '{{.Tag}}' | while read -r tag; do
    [ "$tag" = "$RELEASE" ] || [ "$tag" = "$before" ] || docker rmi "ismatimes-web:$tag" >/dev/null || true
  done
  echo "Version $RELEASE is online and healthy."
}
main
exit
