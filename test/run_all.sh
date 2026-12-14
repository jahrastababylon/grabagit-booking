#!/bin/sh
# each suite starts from a clean database; older suites run on the schema they were written for
set -e
cd "$(dirname "$0")/.."
for t in test_db test_v3; do ./test/reset.sh 4 >/dev/null 2>&1; printf "%s (v4): " $t; python3 test/$t.py | tail -1; done
for t in test_v2 test_v4 test_v5 test_v6 test_v7; do ./test/reset.sh 7 >/dev/null 2>&1; printf "%s (v7): " $t; python3 test/$t.py | tail -1; done
