#!/usr/bin/env bash
# Starts the production build with an empty database and example records, then takes pictures of it.
#   bash scripts/snapshots.sh web | android | ios      (run `npm run build` first)
set -euo pipefail
cd "$(dirname "$0")/.."
target=$1 port=${E2E_PORT:-3310}
# An Android emulator reaches this computer as 127.0.0.1, while "localhost" may mean only the IPv6 address.
[ "$target" = android ] && export E2E_HOST=127.0.0.1
# Node gives up on an address after 250 ms, which is too soon on a computer that is still starting a simulator.
export NODE_OPTIONS="${NODE_OPTIONS:-} --network-family-autoselection-attempt-timeout=5000"
npx tsx tests/e2e/stack.ts > stack.log 2>&1 & stack=$!
trap 'kill $stack 2>/dev/null || true' EXIT
for _ in $(seq 120); do curl -fs "http://localhost:$port/api/health" > /dev/null && break; sleep 2; done
curl -fs "http://localhost:$port/api/health" > /dev/null || { tail -50 stack.log; echo "Error: the server did not start"; exit 1; }
npx tsx tests/snapshots/seed.ts > snapshot-accounts.json
if [ "$target" = web ]; then
  # The database is the throwaway one of tests/e2e/stack.ts.
  admin=$(node -p "JSON.parse(require('fs').readFileSync('snapshot-accounts.json')).staff.email")
  db=postgresql://postgres:postgres@localhost:54331/growai_e2e
  DATABASE_URL=$db DIRECT_URL=$db npx tsx scripts/grant-admin.ts "$admin"
  npx playwright test -c tests/snapshots/playwright.config.ts; exit; fi
field() { node -p "JSON.parse(require('fs').readFileSync('snapshot-accounts.json')).full.$1"; }
host=localhost; [ "$target" = android ] && host=10.0.2.2
device=${DEVICE:-emulator-5554} email=$(field email) password=$(field password)
(cd growai_app && flutter drive --driver=test_driver/integration_test.dart --target=integration_test/app_test.dart -d "$device" \
  --dart-define=API_URL="http://$host:$port" --dart-define=EMAIL="$email" --dart-define=PASSWORD="$password")
node scripts/snapshot-index.mjs phone "$target" "${DEVICE_NAME:-$target}"
