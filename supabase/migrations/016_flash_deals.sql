-- =====================================================================
-- Garak 016: Shared «العروض الخاطفة» (public.flash_deals)
-- Safe & idempotent — run anytime in Supabase SQL Editor.
-- Allows merchants to publish real expiring flash deals visible to ALL
-- neighbors on the home page (with strict RLS, 48h cap & rate_guard).
-- =====================================================================

begin;

create table if not exists public.flash_deals (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,80}$'),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  listing_id text,
  biz_name text not null check (char_length(biz_name) between 2 and 120),
  title text not null check (char_length(title) between 2 and 200),
  village text not null default '' check (char_length(village) <= 80),
  phone text not null default '' check (char_length(phone) <= 25),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.flash_deals enable row level security;

drop policy if exists flash_read on public.flash_deals;
drop policy if exists flash_add on public.flash_deals;
drop policy if exists flash_remove on public.flash_deals;

create policy flash_read on public.flash_deals
  for select using (expires_at > now() or owner = auth.uid() or public.is_admin());

create policy flash_add on public.flash_deals
  for insert to authenticated
  with check (
    owner = auth.uid()
    and expires_at > now()
    and expires_at <= now() + interval '48 hours'
  );

create policy flash_remove on public.flash_deals
  for delete to authenticated
  using (owner = auth.uid() or public.is_admin());

grant select on public.flash_deals to anon, authenticated;
grant insert, delete on public.flash_deals to authenticated;

drop trigger if exists rate_guard on public.flash_deals;
create trigger rate_guard
  before insert on public.flash_deals
  for each row execute function public.rate_guard('5', '1 day');

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'flash_deals'
  ) then
    alter publication supabase_realtime add table public.flash_deals;
  end if;
end $$;

commit;

-- Quick verification
select count(*) as flash_deals_ready from public.flash_deals;
