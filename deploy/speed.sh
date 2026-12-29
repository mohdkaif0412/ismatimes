#!/bin/sh
# Shows how fast the website answered in the last 24 hours, and how many errors there were.
# Pages that Cloudflare answers from its own copy never arrive here, so they are not counted.
set -eu
cd "$(dirname "$0")"
RELEASE=$(sed -n 's/^RELEASE=//p' .release 2>/dev/null || true) \
  docker compose exec -T web node --disable-warning=ExperimentalWarning deploy/speed.mjs
