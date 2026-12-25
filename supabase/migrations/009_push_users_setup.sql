-- =====================================================================
-- GARAK v72 — ENABLE CLOSED-APP PUSH NOTIFICATIONS FOR ALL USERS
-- Allows every authenticated user (customer, courier, shop owner, admin)
-- to manage ONLY their own push subscription (owner = auth.uid()).
-- Keeps service_role read/delete access for Edge Function delivery.
-- Safe to re-run (idempotent).
-- =====================================================================
begin;

drop policy if exists push_subs_admin_all on public.push_subscriptions;
drop policy if exists push_subs_owner_all on public.push_subscriptions;

create policy push_subs_owner_all on public.push_subscriptions
  for all to authenticated
  using (owner = auth.uid())
  with check (owner = auth.uid());

revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions to service_role;

commit;

-- Quick verification
select policyname, cmd, qual
from pg_policies
where schemaname = 'public' and tablename = 'push_subscriptions';
