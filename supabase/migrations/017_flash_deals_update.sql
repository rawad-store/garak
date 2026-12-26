-- =====================================================================
-- Garak 017: Allow Flash Deal owner & admin to UPDATE their deals
-- Safe & idempotent — run anytime in Supabase SQL Editor.
-- =====================================================================

begin;

drop policy if exists flash_edit on public.flash_deals;
create policy flash_edit on public.flash_deals
  for update to authenticated
  using (owner = auth.uid() or public.is_admin())
  with check (
    (owner = auth.uid() or public.is_admin())
    and expires_at > now()
    and expires_at <= now() + interval '48 hours'
  );

grant update on public.flash_deals to authenticated;

commit;

-- Quick verification
select policyname, cmd
from pg_policies
where schemaname = 'public' and tablename = 'flash_deals'
order by policyname;
