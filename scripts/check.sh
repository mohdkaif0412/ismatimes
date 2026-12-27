#!/bin/sh
# Runs every check. Independent checks run at the same time.
cd "$(dirname "$0")/.." || exit 1
logs=$(mktemp -d); failed=0
step() { name=$1; shift; "$@" >"$logs/$name" 2>&1; echo $? >"$logs/$name.code"; }
report() {
  code=$(cat "$logs/$1.code")
  if [ "$code" = 0 ]; then echo "PASS  $1"; else echo "FAIL  $1"; cat "$logs/$1"; failed=1; fi
}
export PATH="$PWD/node_modules/.bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1

step lint eslint . --max-warnings 0 &
step tests vitest run &
{ step typecheck sh -c 'next typegen && tsc --noEmit'; step build next build; } &
wait
for name in typecheck lint tests build; do report $name; done
if [ "$(cat "$logs/build.code")" = 0 ]; then
  step browser playwright test; report browser
else
  echo "SKIP  browser (the build failed)"
fi
grep -hE '^ +(Tests|[0-9]+ passed)' "$logs/tests" "$logs/browser" 2>/dev/null
exit $failed
