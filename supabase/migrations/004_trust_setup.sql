create extension if not exists pgcrypto with schema extensions;

-- =====================================================================
-- نظام الثقة والأمان وتقييم المندوبين لمنصة جارك (trust-setup.sql — v39 المُحصَّن)
-- يُنفّذ داخل Supabase > SQL Editor بعد الملفات السابقة (آمن عند إعادة التشغيل)
-- الترتيب المعتمد:
--   1. setup.sql
--   2. delivery-setup.sql
--   3. subscriptions-setup.sql
--   4. security-hardening.sql
--   5. trust-setup.sql  <-- هذا الملف
--   6. assign-owner.sql
--   7. enable-realtime.sql
--   8. security-patch-v54.sql
--   9. security-patch-v58.sql
-- يشمل:
--   - خزنة معزولة لكود الاستلام السري (delivery_order_secrets) لا يقرأها المندوب أبداً
--   - منع تحويل الطلب إلى «تم التسليم» مباشرة بدون التحقق من الكود عبر RPC
--   - حماية من تخمين الكود (قفل 15 دقيقة بعد 5 محاولات خاطئة)
--   - قصر تقييم المندوب على من لديه طلب «تم التسليم» فعلاً مع ذلك المندوب (أو المشرف)
-- =====================================================================

begin;

-- 1) حقول الثقة والتقييم على جدول المندوبين
alter table public.couriers
  add column if not exists id_verified boolean not null default false,
  add column if not exists rating_avg numeric(3,2) not null default 0 check (rating_avg >= 0 and rating_avg <= 5),
  add column if not exists rating_count int not null default 0 check (rating_count >= 0);

create or replace function public.couriers_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('postgres', 'supabase_admin')
     or current_setting('role', true) = 'service_role'
     or is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.approved := false;
    new.plan := 'مجاني';
    new.completed_orders := 0;
    new.id_verified := false;
    new.rating_avg := 0;
    new.rating_count := 0;
  else
    new.approved := old.approved;
    new.owner := old.owner;
    new.plan := old.plan;
    new.completed_orders := old.completed_orders;
    new.id_verified := old.id_verified;
    new.rating_avg := old.rating_avg;
    new.rating_count := old.rating_count;
  end if;
  return new;
end;
$$;

-- 2) خزنة كود الاستلام السري المعزولة (لا يملك المندوب أو الزائر أي صلاحية قراءة عليها)
alter table public.delivery_orders
  add column if not exists delivery_pin text check (delivery_pin is null or delivery_pin ~ '^\d{4}$');

create table if not exists public.delivery_order_secrets (
  order_id text primary key references public.delivery_orders(id) on delete cascade,
  pin_plain text not null check (pin_plain ~ '^\d{4}$'),
  pin_hash text not null,
  pin_attempts int not null default 0 check (pin_attempts >= 0),
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

alter table public.delivery_order_secrets enable row level security;
-- لا توجد أي سياسات SELECT/INSERT/UPDATE/DELETE للمستخدمين العاديين أو المندوبين
revoke all on public.delivery_order_secrets from anon, authenticated;

-- ترحيل أي أكواد قديمة موجودة في delivery_orders إلى الخزنة المعزولة ثم مسحها من الجدول العام
insert into public.delivery_order_secrets (order_id, pin_plain, pin_hash)
select
  o.id,
  o.delivery_pin,
  encode(sha256(convert_to(o.delivery_pin || ':' || o.id, 'UTF8')), 'hex')
from public.delivery_orders o
where o.delivery_pin is not null
  and o.delivery_pin ~ '^\d{4}$'
on conflict (order_id) do nothing;

update public.delivery_orders set delivery_pin = null where delivery_pin is not null;

-- توليد الكود عند إنشاء أي طلب جديد داخل الخزنة فقط وإبقاء delivery_pin = null للخصوصية الكاملة
create or replace function public.delivery_orders_pin_gen()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_pin text;
begin
  if tg_op = 'INSERT' then
    v_pin := lpad((((('x' || substr(encode(gen_random_bytes(4), 'hex'), 1, 7))::bit(28)::int) % 9000) + 1000)::text, 4, '0');
    new.delivery_pin := null;
    -- يُحفظ الكود بعد الإدخال عبر تريجر AFTER INSERT
    perform set_config('garak.new_order_pin', v_pin, true);
  elsif tg_op = 'UPDATE' then
    new.delivery_pin := null;
  end if;
  return new;
end;
$$;

create or replace function public.delivery_orders_pin_save()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_pin text := nullif(current_setting('garak.new_order_pin', true), '');
begin
  if v_pin is null or v_pin !~ '^\d{4}$' then
    v_pin := lpad((((('x' || substr(encode(gen_random_bytes(4), 'hex'), 1, 7))::bit(28)::int) % 9000) + 1000)::text, 4, '0');
  end if;
  insert into public.delivery_order_secrets (order_id, pin_plain, pin_hash)
  values (
    new.id,
    v_pin,
    encode(sha256(convert_to(v_pin || ':' || new.id, 'UTF8')), 'hex')
  )
  on conflict (order_id) do nothing;
  perform set_config('garak.new_order_pin', '', true);
  return null;
end;
$$;

drop trigger if exists aa_delivery_orders_pin on public.delivery_orders;
create trigger aa_delivery_orders_pin
  before insert or update on public.delivery_orders
  for each row execute function public.delivery_orders_pin_gen();

drop trigger if exists aa_delivery_orders_pin_save on public.delivery_orders;
create trigger aa_delivery_orders_pin_save
  after insert on public.delivery_orders
  for each row execute function public.delivery_orders_pin_save();

-- تحديث حارس الطلبات: منع المندوب من تحويل الحالة إلى delivered مباشرة بدون التحقق من الكود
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

  -- UPDATE: منع تعديل الحقول الحساسة من غير المشرف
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
      select 1 from public.couriers c where c.id = old.courier_id and c.owner = auth.uid() and c.approved = true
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
    -- حماية حقيقية: لا يمكن إنهاء الطلب كمُسلّم بدون تأكيد كود الاستلام السري من العميل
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

-- دالة آمنة لإرجاع كود الاستلام السري لصاحب الطلب (العميل) أو المشرف فقط — مستحيل للمندوب
create or replace function public.get_my_order_pin(p_order_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed boolean := false;
  v_pin text;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  select exists (
    select 1 from public.delivery_orders o
    where o.id = p_order_id and (o.owner = auth.uid() or is_admin())
  ) into v_allowed;

  if not v_allowed then
    raise exception 'غير مصرح لك بعرض كود هذا الطلب';
  end if;

  select s.pin_plain into v_pin
  from public.delivery_order_secrets s
  where s.order_id = p_order_id;

  return v_pin;
end;
$$;

revoke all on function public.get_my_order_pin(text) from public, anon;
grant execute on function public.get_my_order_pin(text) to authenticated;

-- دالة تأكيد التسليم بالكود السري (مع حماية من التخمين: قفل 15 دقيقة بعد 5 أخطاء)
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
      select 1 from public.couriers c where c.id = v_ord.courier_id and c.owner = auth.uid() and c.approved = true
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

-- 3) جدول تقييمات المندوبين — قصر التقييم على من لديه طلب «تم التسليم» مع المندوب (أو المشرف)
create table if not exists public.courier_reviews (
  id text primary key,
  courier_id text not null references public.couriers(id) on delete cascade,
  order_id text references public.delivery_orders(id) on delete set null,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  author text not null check (char_length(author) between 1 and 80),
  stars int not null check (stars between 1 and 5),
  text text not null default '' check (char_length(text) <= 400),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.courier_reviews drop constraint if exists courier_reviews_id_safe;
alter table public.courier_reviews add constraint courier_reviews_id_safe check (id ~ '^[A-Za-z0-9_-]{1,64}$') not valid;

create unique index if not exists idx_courier_reviews_owner_order
  on public.courier_reviews (owner, order_id)
  where order_id is not null;

create index if not exists idx_courier_reviews_courier
  on public.courier_reviews (courier_id, approved, created_at desc);

alter table public.courier_reviews enable row level security;

drop policy if exists crev_read on public.courier_reviews;
drop policy if exists crev_add on public.courier_reviews;
drop policy if exists crev_edit on public.courier_reviews;
drop policy if exists crev_remove on public.courier_reviews;

create policy crev_read on public.courier_reviews
  for select using (approved or owner = auth.uid() or is_admin());

create policy crev_add on public.courier_reviews
  for insert to authenticated
  with check (
    owner = auth.uid()
    and approved = false
    and (
      is_admin()
      or exists (
        select 1 from public.delivery_orders o
        where o.courier_id = courier_reviews.courier_id
          and o.owner = auth.uid()
          and o.status = 'delivered'
      )
    )
  );

create policy crev_edit on public.courier_reviews
  for update to authenticated
  using (is_admin()) with check (is_admin());

create policy crev_remove on public.courier_reviews
  for delete to authenticated
  using (is_admin() or owner = auth.uid());

do $$
begin
  if exists (select 1 from pg_proc where pronamespace='public'::regnamespace and proname='rate_guard') then
    drop trigger if exists rate_guard on public.courier_reviews;
    create trigger rate_guard before insert on public.courier_reviews
      for each row execute function public.rate_guard('5', '1 day');
  end if;
end $$;

create or replace function public.courier_reviews_recalc()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cid text := coalesce(new.courier_id, old.courier_id);
begin
  if v_cid is null then return null; end if;
  update public.couriers c
     set rating_avg = coalesce((select round(avg(r.stars)::numeric, 2) from public.courier_reviews r where r.courier_id = v_cid and r.approved), 0),
         rating_count = (select count(*) from public.courier_reviews r where r.courier_id = v_cid and r.approved)
   where c.id = v_cid;
  return null;
end;
$$;

drop trigger if exists courier_reviews_recalc on public.courier_reviews;
create trigger courier_reviews_recalc
  after insert or update or delete on public.courier_reviews
  for each row execute function public.courier_reviews_recalc();

revoke all on public.courier_reviews from anon, authenticated;
grant select on public.courier_reviews to anon, authenticated;
grant insert, delete on public.courier_reviews to authenticated;
grant update on public.courier_reviews to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'courier_reviews'
  ) then
    alter publication supabase_realtime add table public.courier_reviews;
  end if;
end $$;

commit;
