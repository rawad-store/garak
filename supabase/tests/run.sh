#!/usr/bin/env bash
# يتطلب Postgres محلياً وقاعدة فارغة: PGDATABASE=garak_test bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")"
psql -q -v ON_ERROR_STOP=1 -f stub.sql
for f in ../migrations/0*.sql; do psql -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null; done
psql -q -v ON_ERROR_STOP=1 -f abuse_test.sql
