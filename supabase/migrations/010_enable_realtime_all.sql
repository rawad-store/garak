-- =====================================================================
-- GARAK v65 — ENABLE SUPABASE REALTIME FOR ALL LIVE TABLES
-- Run once in Supabase > SQL Editor (safe to re-run / idempotent).
-- =====================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array['reviews', 'courier_reviews', 'couriers', 'delivery_orders', 'listings']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- Quick verification (should return 5 rows)
select tablename, '✅ realtime enabled' as status
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
  and tablename in ('reviews', 'courier_reviews', 'couriers', 'delivery_orders', 'listings')
order by tablename;
