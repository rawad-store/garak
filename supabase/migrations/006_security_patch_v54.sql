-- =====================================================================
-- GARAK v54 — SECURITY PATCH (Run ONCE in Supabase > SQL Editor)
-- Fixes:
--   1. CRITICAL Stored XSS: strips protected keys from listings.data
--      on INSERT/UPDATE and cleans existing rows.
--   2. Re-approval guard: non-admin edits (with auth.uid() present) to
--      name/phone/image/category return the listing to pending review.
--      Edits made directly in Supabase Dashboard (auth.uid() IS NULL)
--      do NOT accidentally unpublish the listing.
--   3. Courier review lock: requires valid delivered order_id owned by
--      the reviewer and enforces one review per (order_id, owner).
-- Note: If you ever re-run trust-setup.sql, re-run this patch after it.
-- =====================================================================

-- 1) Strip reserved/protected keys from public.listings.data
create or replace function public.strip_listing_data()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.data is not null and jsonb_typeof(new.data) = 'object' then
    new.data := new.data - array[
      'views',
      'clicks',
      'reviews',
      '_cloud',
      '_owner',
      '_approved'
    ];
  else
    new.data := '{}'::jsonb;
  end if;
  return new;
end;
$$;

drop trigger if exists zz_strip on public.listings;
create trigger zz_strip
  before insert or update on public.listings
  for each row execute function public.strip_listing_data();

-- Clean any existing rows immediately
update public.listings set data = data;


-- 2) Require re-approval when a non-admin user changes core listing fields
create or replace function public.listings_reapprove_on_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() and coalesce(old.approved, false) = true then
    if coalesce(new.data->>'name', '')     is distinct from coalesce(old.data->>'name', '')
    or coalesce(new.data->>'phone', '')    is distinct from coalesce(old.data->>'phone', '')
    or coalesce(new.data->>'image', '')    is distinct from coalesce(old.data->>'image', '')
    or coalesce(new.data->>'category', '') is distinct from coalesce(old.data->>'category', '')
    then
      new.approved := false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists zz_reapprove_listing on public.listings;
create trigger zz_reapprove_listing
  before update on public.listings
  for each row execute function public.listings_reapprove_on_edit();


-- 3) Lock courier_reviews INSERT to a real delivered order_id owned by auth.uid()
drop policy if exists crev_add on public.courier_reviews;
create policy crev_add on public.courier_reviews
  for insert to authenticated
  with check (
    owner = auth.uid()
    and approved = false
    and (
      public.is_admin()
      or (
        order_id is not null
        and exists (
          select 1
          from public.delivery_orders o
          where o.id = courier_reviews.order_id
            and o.courier_id = courier_reviews.courier_id
            and o.owner = auth.uid()
            and o.status = 'delivered'
        )
      )
    )
  );

-- Prevent duplicate reviews for the same delivered order by the same user
create unique index if not exists crev_one_per_order_idx
  on public.courier_reviews (order_id, owner)
  where order_id is not null;


-- 4) Verification query — polluted_listings MUST be 0
select
  (select count(*) from public.listings
   where data ?| array['views','clicks','reviews','_cloud','_owner','_approved']) as polluted_listings,
  (select count(*) from pg_trigger where tgname in ('zz_strip', 'zz_reapprove_listing')) as active_triggers,
  (select count(*) from pg_policies where tablename = 'courier_reviews' and policyname = 'crev_add') as crev_policy_ok;
