#!/bin/sh
# each suite starts from a clean database
set -e
cd "$(dirname "$0")/.."
for t in test_db test_v2 test_v3 test_v4; do ./test/reset.sh >/dev/null 2>&1; printf "%s: " $t; python3 test/$t.py | tail -1; done
