-- =====================================================================
-- GARAK v58 — SECURITY & INTEGRITY PATCH (Run ONCE in Supabase > SQL Editor)
-- Safe to re-run (idempotent). Run AFTER security-patch-v54.sql.
-- Fixes:
--   1. Revoked courier guard: requires c.approved = true in both
--      delivery_orders_guard() and confirm_delivery_with_pin().
--   2. Removes duplicate unique index crev_one_per_order_idx on
--      public.courier_reviews (keeps idx_courier_reviews_owner_order).
--   3. Validates p_kind in ('listing','courier') inside admin_subscribe().
--   4. Restricts expire_plans() execution to admin / service_role / postgres
--      so anonymous visitors cannot trigger bulk updates repeatedly.
--   5. Validates p_kind in ('view','click') inside increment_metric().
-- =====================================================================

begin;

-- 1) Update delivery_orders_guard() to require c.approved = true
create or replace function public.delivery_orders_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_is_courier boolean := false;
  v_pin_ok boolean := (current_setting('garak.pin_verified', true) = '1');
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
  else
    raise exception 'غير مصرح لك بتعديل هذا الطلب';
  end if;

  return new;
end;
$$;

-- 2) Update confirm_delivery_with_pin() to require c.approved = true
create or replace function public.confirm_delivery_with_pin(p_order_id text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ord public.delivery_orders%rowtype;
  v_sec public.delivery_order_secrets%rowtype;
  v_is_courier boolean := false;
  v_clean text := regexp_replace(coalesce(p_pin, ''), '\D', '', 'g');
  v_hash text;
  v_attempts int;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'يجب تسجيل الدخول أولاً');
  end if;

  select * into v_ord from public.delivery_orders where id = p_order_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'الطلب غير موجود');
  end if;

  if v_ord.courier_id is not null then
    select exists (
      select 1 from public.couriers c
      where c.id = v_ord.courier_id and c.owner = auth.uid() and c.approved = true
    ) into v_is_courier;
  end if;

  if not (v_is_courier or is_admin()) then
    return jsonb_build_object('ok', false, 'error', 'غير مصرح لك بتأكيد تسليم هذا الطلب');
  end if;

  if v_ord.status = 'delivered' then
    return jsonb_build_object('ok', true, 'already_delivered', true);
  end if;

  if v_ord.status = 'cancelled' then
    return jsonb_build_object('ok', false, 'error', 'لا يمكن تسليم طلب ملغى');
  end if;

  if v_clean !~ '^\d{4}$' then
    return jsonb_build_object('ok', false, 'error', 'أدخل كود الاستلام المكوّن من 4 أرقام');
  end if;

  select * into v_sec from public.delivery_order_secrets where order_id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'لا يوجد كود مسجّل لهذا الطلب');
  end if;

  if v_sec.locked_until is not null and v_sec.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'تم قفل إدخال الكود مؤقتاً بعد عدة محاولات خاطئة — حاول بعد 15 دقيقة');
  end if;

  v_hash := encode(sha256(convert_to(v_clean || ':' || p_order_id, 'UTF8')), 'hex');
  if v_hash <> v_sec.pin_hash then
    v_attempts := v_sec.pin_attempts + 1;
    update public.delivery_order_secrets
       set pin_attempts = v_attempts,
           locked_until = case when v_attempts >= 5 then now() + interval '15 minutes' else null end
     where order_id = p_order_id;
    if v_attempts >= 5 then
      return jsonb_build_object('ok', false, 'error', 'كود خاطئ — تم قفل المحاولات لمدة 15 دقيقة لحماية الطلب');
    end if;
    return jsonb_build_object('ok', false, 'error', format('كود الاستلام غير صحيح — تبقّت %s محاولة', 5 - v_attempts));
  end if;

  update public.delivery_order_secrets
     set pin_attempts = 0, locked_until = null
   where order_id = p_order_id;

  perform set_config('garak.pin_verified', '1', true);
  update public.delivery_orders
     set status = 'delivered', updated_at = now()
   where id = p_order_id;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.confirm_delivery_with_pin(text, text) from public, anon;
grant execute on function public.confirm_delivery_with_pin(text, text) to authenticated;

-- 3) Drop duplicate unique index on public.courier_reviews (keep idx_courier_reviews_owner_order)
drop index if exists public.crev_one_per_order_idx;
create unique index if not exists idx_courier_reviews_owner_order
  on public.courier_reviews (owner, order_id)
  where order_id is not null;

-- 4) Validate p_kind inside admin_subscribe()
create or replace function public.admin_subscribe(p_kind text, p_id text, p_months int, p_amount numeric, p_method text)
returns date language plpgsql security definer set search_path = public as $$
declare v_end date;
begin
  if not is_admin() then raise exception 'للمشرف فقط'; end if;
  if p_kind not in ('listing','courier') then raise exception 'نوع اشتراك غير صالح'; end if;
  select (greatest((now() at time zone 'Africa/Cairo')::date,
            (select free_until from platform_settings),
            coalesce((select max(ends) from subscriptions where kind = p_kind and target_id = p_id), '-infinity'::date))
          + make_interval(months => p_months))::date into v_end;
  if p_kind = 'listing' then
    update listings set data = data || '{"plan":"مميز"}' where id = p_id;
  else
    update couriers set plan = 'مميز' where id = p_id;
  end if;
  if not found then raise exception 'غير موجود'; end if;
  insert into subscriptions(kind,target_id,months,amount,method,ends) values (p_kind,p_id,p_months,p_amount,p_method,v_end);
  return v_end;
end $$;

-- 5) Restrict expire_plans() so anonymous visitors cannot trigger bulk updates
create or replace function public.expire_plans() returns void
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not (current_user in ('postgres','supabase_admin') or current_setting('role', true) = 'service_role' or is_admin()) then
    raise exception 'للمشرف فقط';
  end if;
  if today <= (select free_until from platform_settings) then return; end if;
  update listings l set data = l.data || '{"plan":"مجاني"}' where l.data->>'plan' = 'مميز'
    and not exists (select 1 from subscriptions s where s.kind='listing' and s.target_id=l.id and s.ends >= today);
  update couriers c set plan = 'مجاني' where c.plan = 'مميز'
    and not exists (select 1 from subscriptions s where s.kind='courier' and s.target_id=c.id and s.ends >= today);
end $$;

revoke all on function public.expire_plans() from public, anon;
grant execute on function public.expire_plans() to authenticated;

-- 6) Strictly validate p_kind inside increment_metric()
create or replace function public.increment_metric(p_id text, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('view', 'click') then return; end if;
  perform set_config('app.garak_metric_bump', '1', true);
  if p_kind = 'view' then
    update public.listings set views = views + 1 where id = p_id and approved = true;
  elsif p_kind = 'click' then
    update public.listings set clicks = clicks + 1 where id = p_id and approved = true;
  end if;
end;
$$;

grant execute on function public.increment_metric(text, text) to anon, authenticated;

commit;

-- 7) Quick verification
select
  (select count(*) from pg_indexes where schemaname = 'public' and indexname = 'crev_one_per_order_idx') as duplicate_idx_should_be_0,
  (select count(*) from pg_indexes where schemaname = 'public' and indexname = 'idx_courier_reviews_owner_order') as canonical_idx_should_be_1;
