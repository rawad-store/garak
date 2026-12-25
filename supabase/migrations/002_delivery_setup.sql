-- =====================================================================
-- تأسيس نظام التوصيل السريع والمندوبين لمنصة جارك (delivery-setup.sql — v20)
-- يُنفّذ مرة واحدة داخل Supabase > SQL Editor (آمن عند إعادة التشغيل)
-- يشمل: الجداول، الحماية (RLS + Triggers)، عداد الطلبات المنجزة، الفهارس، وRealtime
-- =====================================================================

-- 1) جدول المندوبين والمركبات (public.couriers)
create table if not exists public.couriers (
  id text primary key,
  owner uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (char_length(phone) between 7 and 20),
  vehicle text not null default 'موتوسيكل' check (vehicle in ('موتوسيكل','توك توك','تروسكل','سيارة','عجلة/مشي')),
  village text not null default 'الصوة' check (char_length(village) between 1 and 60),
  service_area text not null default '' check (char_length(service_area) <= 120),
  rate_note text not null default '' check (char_length(rate_note) <= 120),
  is_available boolean not null default false,
  approved boolean not null default false,
  plan text not null default 'مجاني' check (plan in ('مجاني','مميز')),
  completed_orders int not null default 0 check (completed_orders >= 0),
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.couriers drop constraint if exists couriers_id_safe;
alter table public.couriers add constraint couriers_id_safe check (id ~ '^[A-Za-z0-9_-]{1,64}$') not valid;

create index if not exists idx_couriers_public on public.couriers (approved, is_available desc, plan);

alter table public.couriers enable row level security;

drop policy if exists couriers_read on public.couriers;
drop policy if exists couriers_add on public.couriers;
drop policy if exists couriers_edit on public.couriers;
drop policy if exists couriers_remove on public.couriers;

create policy couriers_read on public.couriers
  for select using (approved or owner = auth.uid() or is_admin());

create policy couriers_add on public.couriers
  for insert to authenticated
  with check (owner = auth.uid() and approved = false);

create policy couriers_edit on public.couriers
  for update to authenticated
  using (owner = auth.uid() or is_admin())
  with check (owner = auth.uid() or is_admin());

create policy couriers_remove on public.couriers
  for delete to authenticated
  using (owner = auth.uid() or is_admin());

-- حماية حقول الموافقة والباقة وعدد الطلبات المنجزة للمندوبين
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
  else
    new.approved := old.approved;
    new.owner := old.owner;
    new.plan := old.plan;
    new.completed_orders := old.completed_orders;
  end if;
  return new;
end;
$$;

drop trigger if exists couriers_guard on public.couriers;
create trigger couriers_guard
  before insert or update on public.couriers
  for each row execute function public.couriers_guard();

revoke all on public.couriers from anon, authenticated;
grant select on public.couriers to anon, authenticated;
grant insert, update, delete on public.couriers to authenticated;

-- 2) جدول طلبات التوصيل (public.delivery_orders) — خصوصية كاملة لأرقام العملاء
create table if not exists public.delivery_orders (
  id text primary key,
  owner uuid not null references auth.users on delete cascade,
  listing_id text,
  listing_name text not null default '' check (char_length(listing_name) <= 120),
  courier_id text references public.couriers(id) on delete set null,
  customer_name text not null check (char_length(customer_name) between 1 and 80),
  customer_phone text not null check (char_length(customer_phone) between 7 and 20),
  pickup_place text not null check (char_length(pickup_place) between 2 and 140),
  dropoff_area text not null check (char_length(dropoff_area) between 2 and 140),
  items_text text not null check (char_length(items_text) between 2 and 500),
  estimated_fee numeric check (estimated_fee is null or (estimated_fee >= 0 and estimated_fee < 10000)),
  payment_method text not null default 'cash' check (payment_method in ('cash','wallet')),
  status text not null default 'new' check (status in ('new','accepted','on_the_way','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.delivery_orders drop constraint if exists delivery_orders_id_safe;
alter table public.delivery_orders add constraint delivery_orders_id_safe check (id ~ '^[A-Za-z0-9_-]{1,64}$') not valid;

create index if not exists idx_orders_owner on public.delivery_orders (owner, created_at desc);
create index if not exists idx_orders_courier on public.delivery_orders (courier_id, status);

alter table public.delivery_orders enable row level security;

drop policy if exists orders_read on public.delivery_orders;
drop policy if exists orders_add on public.delivery_orders;
drop policy if exists orders_edit on public.delivery_orders;
drop policy if exists orders_remove on public.delivery_orders;

-- خصوصية: يرى الطلب صاحبه، أو المندوب المعيّن، أو المشرف فقط
create policy orders_read on public.delivery_orders
  for select to authenticated
  using (
    owner = auth.uid()
    or is_admin()
    or exists (select 1 from public.couriers c where c.id = courier_id and c.owner = auth.uid())
  );

create policy orders_add on public.delivery_orders
  for insert to authenticated
  with check (owner = auth.uid() and status = 'new');

create policy orders_edit on public.delivery_orders
  for update to authenticated
  using (
    owner = auth.uid()
    or is_admin()
    or exists (select 1 from public.couriers c where c.id = courier_id and c.owner = auth.uid())
  )
  with check (
    status in ('new','accepted','on_the_way','delivered','cancelled')
  );

create policy orders_remove on public.delivery_orders
  for delete to authenticated
  using (is_admin());

-- حراسة حقول الطلب ومنع التلاعب بالملكية أو المندوب أو الرسوم أو الحالة
create or replace function public.delivery_orders_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_is_courier boolean := false;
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
  new.created_at := old.created_at;
  new.updated_at := now();

  -- هل المعدِّل هو المندوب المعيّن لهذا الطلب؟
  if old.courier_id is not null then
    select exists (
      select 1 from public.couriers c where c.id = old.courier_id and c.owner = auth.uid()
    ) into v_is_courier;
  end if;

  if v_is_courier then
    -- المندوب يغيّر الحالة فقط دون تغيير بيانات العميل أو تفاصيل الطلب
    new.customer_name := old.customer_name;
    new.customer_phone := old.customer_phone;
    new.pickup_place := old.pickup_place;
    new.dropoff_area := old.dropoff_area;
    new.items_text := old.items_text;
    if new.status not in ('new','accepted','on_the_way','delivered','cancelled') then
      raise exception 'حالة طلب غير صالحة';
    end if;
  elsif old.owner = auth.uid() then
    -- العميل يمكنه إلغاء الطلب طالما هو جديد فقط، ولا يمكنه اعتباره مُسلّماً
    if new.status <> old.status and not (old.status = 'new' and new.status = 'cancelled') then
      raise exception 'يمكن للعميل إلغاء الطلب الجديد فقط';
    end if;
  else
    raise exception 'غير مصرح لك بتعديل هذا الطلب';
  end if;

  return new;
end;
$$;

drop trigger if exists delivery_orders_guard on public.delivery_orders;
create trigger delivery_orders_guard
  before insert or update on public.delivery_orders
  for each row execute function public.delivery_orders_guard();

-- زيادة عداد completed_orders تلقائياً عند تسليم الطلب
create or replace function public.delivery_orders_count_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.status = 'delivered'
     and old.status is distinct from 'delivered'
     and new.courier_id is not null then
    update public.couriers
       set completed_orders = completed_orders + 1,
           last_active_at = now()
     where id = new.courier_id;
  end if;
  return new;
end;
$$;

drop trigger if exists delivery_orders_count_completed on public.delivery_orders;
create trigger delivery_orders_count_completed
  after update of status on public.delivery_orders
  for each row execute function public.delivery_orders_count_completed();

revoke all on public.delivery_orders from anon, authenticated;
grant select, insert, update, delete on public.delivery_orders to authenticated;

-- 3) تفعيل البث الفوري (Realtime) لجدولَي المندوبين والطلبات
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'couriers'
  ) then
    alter publication supabase_realtime add table public.couriers;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'delivery_orders'
  ) then
    alter publication supabase_realtime add table public.delivery_orders;
  end if;
end $$;
