#!/bin/sh
# Runs every check. Independent checks run at the same time.
# GitHub gives each part its own computer: ./scripts/check.sh code, tests-1, browser-1 and so on.
# tests/int/check.test.ts makes sure that the parts together leave nothing out.
cd "$(dirname "$0")/.." || exit 1
logs=$(mktemp -d); failed=0
step() { name=$1; shift; "$@" >"$logs/$name" 2>&1; echo $? >"$logs/$name.code"; }
report() {
  code=$(cat "$logs/$1.code")
  if [ "$code" = 0 ]; then echo "PASS  $1"; else echo "FAIL  $1"; cat "$logs/$1"; failed=1; fi
}
export PATH="$PWD/node_modules/.bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1

build() { step build next build; report build; [ "$failed" = 0 ]; }
browser() { step browser playwright test "$@"; report browser; }
sums() { grep -hE '^ +(Tests|[0-9]+ passed)' "$logs/tests" "$logs/browser" 2>/dev/null; }

case "${1:-all}" in
  all)
    step lint eslint . --max-warnings 0 &
    step tests vitest run &
    { step typecheck sh -c 'next typegen && tsc --noEmit'; step build next build; } &
    wait
    for name in typecheck lint tests build; do report $name; done
    if [ "$(cat "$logs/build.code")" = 0 ]; then browser; else echo "SKIP  browser (the build failed)"; fi
    ;;
  code)
    step lint eslint . --max-warnings 0 &
    step typecheck sh -c 'next typegen && tsc --noEmit' &
    wait
    report typecheck; report lint
    ;;
  tests-1) step tests vitest run --shard=1/2; report tests ;;
  tests-2) step tests vitest run --shard=2/2; report tests ;;
  # The files that a part needs run in it too. See playwright.config.ts.
  browser-1) build && browser --project=home --project=colours --project=looks --project=back ;;
  browser-2) build && browser --project=site ;;
  browser-3) build && browser --project=language --project=guide ;;
  browser-4) build && browser --project=public --project=hanging ;;
  *) echo "There is no part called $1"; exit 1 ;;
esac
sums
exit $failed
