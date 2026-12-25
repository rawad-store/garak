-- =====================================================================
-- GARAK v60 — FREE WEB PUSH SUBSCRIPTIONS TABLE (Supabase > SQL Editor)
-- 100% Free (uses standard Browser Push API + VAPID, no paid service).
-- Safe to re-run (idempotent).
-- =====================================================================

begin;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists push_subs_admin_all on public.push_subscriptions;
create policy push_subs_admin_all on public.push_subscriptions
  for all to authenticated
  using (public.is_admin() and owner = auth.uid())
  with check (public.is_admin() and owner = auth.uid());

revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions to service_role;

commit;

-- Quick verification
select count(*) as push_subscriptions_table_ready
from information_schema.tables
where table_schema = 'public' and table_name = 'push_subscriptions';
