-- 018: إصلاحات المراجعة الأمنية (شغّله بعد 017). آمن عند إعادة التشغيل.
begin;

-- 1) حرج: المندوب كان يستطيع إنهاء الطلب بدون كود الاستلام
--    (current_setting يرجع NULL في الاتصال الجديد فيتعطل الشرط not v_pin_ok)
CREATE OR REPLACE FUNCTION public.delivery_orders_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
  else
    raise exception 'غير مصرح لك بتعديل هذا الطلب';
  end if;

  return new;
end;
$function$;

-- 2) منع تزوير created_at للالتفاف على حد الإغراق
create or replace function public.keep_created_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists keep_created_at on public.listings;
create trigger keep_created_at before update on public.listings for each row execute function public.keep_created_at();
drop trigger if exists keep_created_at on public.flash_deals;
create trigger keep_created_at before update on public.flash_deals for each row execute function public.keep_created_at();
drop trigger if exists keep_created_at on public.couriers;
create trigger keep_created_at before update on public.couriers for each row execute function public.keep_created_at();

-- 3) تغيير اسم المندوب أو هاتفه يعيده للمراجعة
create or replace function public.couriers_reapprove() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and (new.name is distinct from old.name or new.phone is distinct from old.phone) then
    new.approved := false;
  end if;
  return new;
end $$;
drop trigger if exists zz_couriers_reapprove on public.couriers;
create trigger zz_couriers_reapprove before update on public.couriers for each row execute function public.couriers_reapprove();

-- 4) لا يُربط عرض خاطف بنشاط لا يملكه الناشر
create or replace function public.flash_owner_check() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() and coalesce(new.listing_id, '') <> ''
     and not exists (select 1 from public.listings l where l.id = new.listing_id and l.owner = auth.uid()) then
    raise exception 'لا يمكنك نشر عرض باسم نشاط لا تملكه';
  end if;
  return new;
end $$;
drop trigger if exists zz_flash_owner_check on public.flash_deals;
create trigger zz_flash_owner_check before insert or update on public.flash_deals for each row execute function public.flash_owner_check();

commit;
