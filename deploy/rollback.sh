#!/bin/sh
# Goes back to the version that was online before the last update. The content stays as it is.
set -eu
cd "$(dirname "$0")"
[ -f .release-before ] || { echo "There is no earlier version on this server."; exit 1; }
. ./.release-before
export RELEASE
docker image inspect "ismatimes-web:$RELEASE" >/dev/null
docker compose up -d --wait --no-build web
cp .release-before .release
echo "Version $RELEASE is online again."
