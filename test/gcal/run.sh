#!/bin/sh
# Google Calendar sync logic against the local test database and a fake Google API (needs: npm i pg in /home/claude)
set -e
cd "$(dirname "$0")/../.."
./test/reset.sh 8 >/dev/null 2>&1 && python3 test/test_v5.py >/dev/null
cp supabase/functions/gcal-sync/index.ts test/gcal/gcal.mjs
node test/gcal/test.mjs
