-- =====================================================================
-- Garak v78/v79 Security Patch (idempotent, safe to re-run anytime)
-- Fixes:
--   1. listings_reapprove_on_edit(): require re-approval when name, phone,
--      whatsapp, image, category, description, address, village, area,
--      location/map_url, hours, offers, or items change.
--   2. delivery_orders_guard_v78():
--      a) Block a courier from assigning a delivery order to themselves
--         on BOTH INSERT and UPDATE (when courier_id is set/changed).
--      b) Lock core order details (pickup, dropoff, items, phone, courier,
--         fee, payment_method) once status leaves 'new' (non-admins).
--   3. Safe read-only verification query at the bottom.
-- =====================================================================

begin;

-- 1) Expand listing re-approval trigger to ALL sensitive/public fields
create or replace function public.listings_reapprove_on_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() and coalesce(old.approved, false) = true then
    if coalesce(new.data->>'name', '')        is distinct from coalesce(old.data->>'name', '')
    or coalesce(new.data->>'phone', '')       is distinct from coalesce(old.data->>'phone', '')
    or coalesce(new.data->>'whatsapp', '')    is distinct from coalesce(old.data->>'whatsapp', '')
    or coalesce(new.data->>'image', '')       is distinct from coalesce(old.data->>'image', '')
    or coalesce(new.data->>'category', '')    is distinct from coalesce(old.data->>'category', '')
    or coalesce(new.data->>'description', '') is distinct from coalesce(old.data->>'description', '')
    or coalesce(new.data->>'address', '')     is distinct from coalesce(old.data->>'address', '')
    or coalesce(new.data->>'village', '')     is distinct from coalesce(old.data->>'village', '')
    or coalesce(new.data->>'area', '')        is distinct from coalesce(old.data->>'area', '')
    or coalesce(new.data->>'location', '')    is distinct from coalesce(old.data->>'location', '')
    or coalesce(new.data->>'map_url', '')     is distinct from coalesce(old.data->>'map_url', '')
    or coalesce(new.data->>'hours', '')       is distinct from coalesce(old.data->>'hours', '')
    or coalesce(new.data->'offers', '[]'::jsonb) is distinct from coalesce(old.data->'offers', '[]'::jsonb)
    or coalesce(new.data->'items', '[]'::jsonb)  is distinct from coalesce(old.data->'items', '[]'::jsonb)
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

-- 2) Prevent courier self-ordering (INSERT & UPDATE) + lock order fields after status != 'new'
create or replace function public.delivery_orders_guard_v78()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_courier_owner uuid;
begin
  -- Block courier self-ordering on INSERT and when courier_id changes on UPDATE (unless admin)
  if new.courier_id is not null and not public.is_admin()
     and (tg_op = 'INSERT' or new.courier_id is distinct from old.courier_id) then
    select owner into v_courier_owner from public.couriers where id = new.courier_id;
    if v_courier_owner is not null and v_courier_owner = new.owner then
      raise exception 'لا يمكن للمندوب طلب توصيل من نفسه';
    end if;
  end if;

  -- Lock order contents/addresses/phone once order is no longer 'new' (unless admin)
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.is_admin() then
    if old.status <> 'new' then
      new.pickup_place   := old.pickup_place;
      new.dropoff_area   := old.dropoff_area;
      new.items_text     := old.items_text;
      new.listing_id     := old.listing_id;
      new.listing_name   := old.listing_name;
      new.customer_name  := old.customer_name;
      new.customer_phone := old.customer_phone;
      new.payment_method := old.payment_method;
      new.estimated_fee  := old.estimated_fee;
      new.courier_id     := old.courier_id;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists zz_delivery_orders_guard_v78 on public.delivery_orders;
create trigger zz_delivery_orders_guard_v78
  before insert or update on public.delivery_orders
  for each row execute function public.delivery_orders_guard_v78();

commit;

-- Quick verification
select tgname, c.relname as table_name
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and tgname in ('zz_reapprove_listing', 'zz_delivery_orders_guard_v78')
order by tgname;
