#!/bin/sh
# Goes back to the version that was online before the last update. The content stays as it is.
set -eu
cd "$(dirname "$0")"
saved() { sed -n 's/^RELEASE=//p' "$1" 2>/dev/null || true; }
start() { RELEASE=$1 docker compose up -d --wait --wait-timeout 180 --no-build web; }

now=$(saved .release)
before=$(saved .release-before)
if [ -z "$before" ] || [ "$before" = "$now" ]; then
  echo "There is no earlier version on this server. Nothing was changed."
  exit 1
fi
docker image inspect "ismatimes-web:$before" >/dev/null || { echo "Version $before is not on this server any more. Nothing was changed."; exit 1; }

if start "$before"; then
  echo "RELEASE=$before" >.release.new && mv .release.new .release
  echo "Version $before is online again and healthy."
  exit 0
fi
echo "Version $before does not work. Starting version $now again..."
if start "$now"; then
  echo "GOING BACK FAILED. Version $now is online and healthy, as before."
else
  echo "GOING BACK FAILED, AND VERSION $now DOES NOT WORK EITHER. The website may be down."
  echo "Look at: docker compose ps, and docker compose logs --tail 100"
fi
exit 1
