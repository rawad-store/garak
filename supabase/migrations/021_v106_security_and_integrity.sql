-- =====================================================================
-- Garak v106: Security, Integrity & Anti-Abuse Hardening Migration
-- Safe & idempotent — run AFTER 020_courier_edit_guard.sql.
-- Fixes:
--   1. Lock delivery order customer/address/items fields after courier accepts
--   2. Prevent extending flash_deals.expires_at on UPDATE (anti-perpetual spam)
--   3. Require owner = auth.uid() when rate_guard skips existing listing upserts
--   4. Guard found_sightings.listing_id against dangling/non-existent IDs
-- =====================================================================

begin;

-- 1) delivery_orders_guard: freeze order details once status leaves 'new'
create or replace function public.delivery_orders_guard()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
declare
  v_is_courier boolean := false;
  v_pin_ok boolean := coalesce(current_setting('garak.pin_verified', true) = '1', false);
begin
  if current_user in ('postgres', 'supabase_admin')
     or current_setting('role', true) = 'service_role'
     or is_admin() then
    new.updated_at := now();
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'new';
    new.estimated_fee := null;
    new.delivery_pin := null;
    new.updated_at := now();
    return new;
  end if;

  new.owner := old.owner;
  new.courier_id := old.courier_id;
  new.listing_id := old.listing_id;
  new.listing_name := old.listing_name;
  new.estimated_fee := old.estimated_fee;
  new.payment_method := old.payment_method;
  new.delivery_pin := null;
  new.created_at := old.created_at;
  new.updated_at := now();

  if old.courier_id is not null then
    select exists (
      select 1 from public.couriers c
      where c.id = old.courier_id and c.owner = auth.uid() and c.approved = true
    ) into v_is_courier;
  end if;

  if v_is_courier then
    new.customer_name := old.customer_name;
    new.customer_phone := old.customer_phone;
    new.pickup_place := old.pickup_place;
    new.dropoff_area := old.dropoff_area;
    new.items_text := old.items_text;
    if new.status not in ('new','accepted','on_the_way','delivered','cancelled') then
      raise exception 'حالة طلب غير صالحة';
    end if;
    if new.status = 'delivered' and old.status <> 'delivered' and not v_pin_ok then
      raise exception 'يجب إدخال كود الاستلام السري (4 أرقام) من العميل لتأكيد التسليم';
    end if;
  elsif old.owner = auth.uid() then
    if new.status <> old.status and not (old.status = 'new' and new.status = 'cancelled') then
      raise exception 'يمكن للعميل إلغاء الطلب الجديد فقط';
    end if;
    if old.status <> 'new' then
      new.customer_name := old.customer_name;
      new.customer_phone := old.customer_phone;
      new.pickup_place := old.pickup_place;
      new.dropoff_area := old.dropoff_area;
      new.items_text := old.items_text;
    end if;
  else
    raise exception 'غير مصرح لك بتعديل هذا الطلب';
  end if;

  return new;
end;
$function$;

-- 2) flash_deals: disallow extending expires_at past original expiration on UPDATE
create or replace function public.flash_no_extend_expiry()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.expires_at > old.expires_at then
      raise exception 'لا يمكن تمديد مدة العرض بعد نشره — يمكنك نشر عرض جديد';
    end if;
    if new.expires_at > old.created_at + interval '48 hours' then
      raise exception 'الحد الأقصى للعرض 48 ساعة من وقت نشره';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists zz_flash_no_extend on public.flash_deals;
create trigger zz_flash_no_extend
  before update on public.flash_deals
  for each row execute function public.flash_no_extend_expiry();

-- 3) rate_guard: only skip existing listings upsert when caller actually owns that row
create or replace function public.rate_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if tg_table_name = 'listings' then
    if exists (select 1 from public.listings where id = new.id and owner = auth.uid()) then
      return new;
    end if;
  end if;
  new.created_at := now();
  perform pg_advisory_xact_lock(hashtext(tg_table_name || auth.uid()::text));
  execute format('select count(*) from public.%I where owner = $1 and created_at > now() - $2', tg_table_name)
    into n using auth.uid(), tg_argv[1]::interval;
  if n >= tg_argv[0]::int then raise exception 'وصلت للحد المسموح، حاول لاحقاً'; end if;
  return new;
end;
$$;

-- 4) found_sightings: clear dangling listing_id references that do not exist or are unapproved
create or replace function public.found_listing_check()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(new.listing_id, '') <> '' then
    if not exists (
      select 1 from public.listings l
      where l.id = new.listing_id and l.approved = true
    ) then
      new.listing_id := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists zz_found_listing_check on public.found_sightings;
create trigger zz_found_listing_check
  before insert or update on public.found_sightings
  for each row execute function public.found_listing_check();

commit;
