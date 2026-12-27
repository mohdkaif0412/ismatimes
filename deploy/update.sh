#!/bin/sh
# Puts the newest version of the code live. Also used for the very first start.
set -eu
cd "$(dirname "$0")"
[ -f .env ] || { echo "First copy env.example to .env here and fill it in."; exit 1; }
git pull --ff-only
RELEASE=$(git rev-parse --short HEAD)
export RELEASE

echo "Building version $RELEASE. The present version stays online meanwhile..."
docker compose build web backup
docker compose up -d --wait db
if [ -f .release ]; then
  echo "Saving a backup first..."
  docker compose up -d backup
  docker compose exec -T backup backup
fi
echo "Updating the database..."
docker compose run --rm --no-deps web node_modules/.bin/payload migrate
docker compose run --rm --no-deps web node_modules/.bin/payload run src/seed.ts
[ ! -f .release ] || cp .release .release-before
echo "RELEASE=$RELEASE" >.release
docker compose up -d --wait web
docker compose up -d
# Keep only this version and the one before it, so the disk does not fill up.
before=$(sed -n 's/^RELEASE=//p' .release-before 2>/dev/null || true)
docker images ismatimes-web --format '{{.Tag}}' | while read -r tag; do
  [ "$tag" = "$RELEASE" ] || [ "$tag" = "$before" ] || docker rmi "ismatimes-web:$tag" >/dev/null || true
done
echo "Version $RELEASE is online."
