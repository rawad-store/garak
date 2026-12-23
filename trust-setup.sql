-- =====================================================================
-- نظام الثقة والأمان وتقييم المندوبين لمنصة جارك (trust-setup.sql — v29)
-- يُنفّذ مرة واحدة داخل Supabase > SQL Editor بعد الملفات السابقة (آمن عند إعادة التشغيل)
-- يشمل: شارة التوثيق بالمعاينة، متوسط التقييمات، كود التسليم السري (4 أرقام)،
--       جدول تقييمات المندوبين (بمراجعة الإدارة)، وتحديث التقييمات تلقائياً
-- =====================================================================

begin;

-- 1) إضافة حقول الثقة والتقييم على جدول المندوبين
alter table public.couriers
  add column if not exists id_verified boolean not null default false,
  add column if not exists rating_avg numeric(3,2) not null default 0 check (rating_avg >= 0 and rating_avg <= 5),
  add column if not exists rating_count int not null default 0 check (rating_count >= 0);

-- تحديث دالة الحراسة couriers_guard لحماية id_verified و rating_avg و rating_count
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

-- 2) إضافة كود التسليم السري (4 أرقام) على جدول طلبات التوصيل
alter table public.delivery_orders
  add column if not exists delivery_pin text check (delivery_pin is null or delivery_pin ~ '^\d{4}$');

-- توليد كود 4 أرقام تلقائياً عند إنشاء أي طلب جديد، وحمايته من التعديل
create or replace function public.delivery_orders_pin_gen()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.delivery_pin is null or new.delivery_pin !~ '^\d{4}$' then
      new.delivery_pin := lpad((floor(random() * 9000)::int + 1000)::text, 4, '0');
    end if;
  elsif tg_op = 'UPDATE' then
    if not is_admin() then
      new.delivery_pin := old.delivery_pin;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists aa_delivery_orders_pin on public.delivery_orders;
create trigger aa_delivery_orders_pin
  before insert or update on public.delivery_orders
  for each row execute function public.delivery_orders_pin_gen();

-- 3) جدول تقييمات المندوبين (public.courier_reviews) — مراجعة الإدارة قبل النشر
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
  with check (owner = auth.uid() and approved = false);

create policy crev_edit on public.courier_reviews
  for update to authenticated
  using (is_admin()) with check (is_admin());

create policy crev_remove on public.courier_reviews
  for delete to authenticated
  using (is_admin() or owner = auth.uid());

-- منع الإغراق إن كانت دالة rate_guard موجودة
do $$
begin
  if exists (select 1 from pg_proc where pronamespace='public'::regnamespace and proname='rate_guard') then
    drop trigger if exists rate_guard on public.courier_reviews;
    create trigger rate_guard before insert on public.courier_reviews
      for each row execute function public.rate_guard('5', '1 day');
  end if;
end $$;

-- تحديث متوسط وعدد تقييمات المندوب تلقائياً (فقط التقييمات المعتمدة)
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

-- تفعيل البث الفوري (Realtime) لتقييمات المندوبين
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
