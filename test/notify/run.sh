#!/bin/sh
set -e
cd "$(dirname "$0")/../.."
./test/reset.sh 7 >/dev/null 2>&1 && python3 test/test_v6.py >/dev/null
cp supabase/functions/notify/index.ts test/notify/notify.mjs
node test/notify/test.mjs
