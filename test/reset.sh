#!/bin/bash
# fresh local database: auth stub + v1 + v2 (+ optional test users)
cd /home/claude/grabagit-booking
# start the local test server if it stopped
su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pg/data status" >/dev/null 2>&1 || { rm -f /tmp/pg/data/postmaster.pid; su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pg/data -o '-k /tmp/pg -p 5544' -l /tmp/pg/log start" >/dev/null; sleep 2; }
P="psql -h /tmp/pg -p 5544 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists gag" -c "create database gag" >/dev/null && $P -d gag -f test/00_auth_stub.sql && $P -d gag -f test/01_supabase_extras.sql && $P -d gag -f supabase/setup_all.sql 2>/dev/null && $P -d gag -f supabase/migrations/20261211000000_staff_news_analytics.sql 2>/dev/null && $P -d gag -f supabase/migrations/20261212000000_trial_teacher_room_consent.sql 2>/dev/null && $P -d gag -f supabase/migrations/20261213000000_cancel_note.sql && { [ "${1:-8}" -lt 5 ] || $P -d gag -f supabase/migrations/20261214000000_studio_rooms_series.sql; } && { [ "${1:-8}" -lt 6 ] || $P -d gag -f supabase/migrations/20261215000000_notifications.sql; } && { [ "${1:-8}" -lt 7 ] || $P -d gag -f supabase/migrations/20261216000000_multi_studio.sql; } && { [ "${1:-8}" -lt 8 ] || $P -d gag -f supabase/migrations/20261217000000_add_families.sql; }
