-- =====================================================================
-- Garak v79: Shared «لقيناها» (found_sightings) table + strict RLS
-- Safe & idempotent — run anytime in Supabase SQL Editor.
-- =====================================================================

begin;

create table if not exists public.found_sightings (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,80}$'),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  item text not null check (char_length(item) between 2 and 120),
  shop text not null check (char_length(shop) between 2 and 120),
  village text not null default '' check (char_length(village) <= 80),
  listing_id text,
  status text not null default 'ok' check (status in ('ok', 'out')),
  created_at timestamptz not null default now()
);

alter table public.found_sightings enable row level security;

drop policy if exists found_read on public.found_sightings;
drop policy if exists found_add on public.found_sightings;
drop policy if exists found_remove on public.found_sightings;

create policy found_read on public.found_sightings
  for select using (true);

create policy found_add on public.found_sightings
  for insert to authenticated
  with check (owner = auth.uid());

create policy found_remove on public.found_sightings
  for delete to authenticated
  using (owner = auth.uid() or public.is_admin());

grant select on public.found_sightings to anon, authenticated;
grant insert, delete on public.found_sightings to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'found_sightings'
  ) then
    alter publication supabase_realtime add table public.found_sightings;
  end if;
end $$;

commit;

-- Quick verification
select count(*) as found_sightings_ready from public.found_sightings;
