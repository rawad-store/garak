-- ⚠️ تنبيه مهم جداً:
-- إعادة تشغيل setup.sql تلغي تشديد الأمان في security-hardening.sql و trust-setup.sql.
-- الترتيب الكامل المعتمد في Supabase SQL Editor:
--   1. setup.sql  2. delivery-setup.sql  3. subscriptions-setup.sql
--   4. security-hardening.sql  5. trust-setup.sql  6. assign-owner.sql  7. enable-realtime.sql
--   8. security-patch-v54.sql  9. security-patch-v58.sql

-- إعداد قاعدة بيانات منصة جارك (Garak) على Supabase
-- يُنفّذ هذا الملف مرة واحدة داخل SQL Editor في لوحة تحكم Supabase.

-- 1) الجداول الأساسية
create table if not exists public.listings (
  id text primary key,
  owner uuid not null references auth.users on delete cascade,
  data jsonb not null check (octet_length(data::text) <= 32768),
  approved boolean not null default false,
  views bigint not null default 0,
  clicks bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.admins (
  uid uuid primary key references auth.users on delete cascade
);

create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  author text not null check (char_length(author) between 1 and 80),
  stars int not null check (stars between 1 and 5),
  text text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.listings enable row level security;
alter table public.admins enable row level security;
alter table public.reviews enable row level security;

-- 2) دالة التحقق من صلاحية المشرف
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists(select 1 from public.admins where uid = auth.uid());
$$;

-- ملاحظة لإضافة أول مشرف بعد إنشاء حسابك من Authentication > Users:
-- insert into public.admins(uid) values ('ضع-هنا-UUID-الخاص-بحسابك');

-- 3) سياسات الوصول (RLS) لجدول الأنشطة
drop policy if exists read on public.listings;
drop policy if exists add on public.listings;
drop policy if exists edit on public.listings;
drop policy if exists remove on public.listings;

create policy read on public.listings
  for select using (approved or owner = auth.uid() or is_admin());

create policy add on public.listings
  for insert to authenticated
  with check (owner = auth.uid() or is_admin());

create policy edit on public.listings
  for update to authenticated
  using (owner = auth.uid() or is_admin())
  with check (owner = auth.uid() or is_admin());

create policy remove on public.listings
  for delete to authenticated
  using (owner = auth.uid() or is_admin());

-- 4) سياسات جدول التقييمات
drop policy if exists reviews_read on public.reviews;
drop policy if exists reviews_add on public.reviews;
drop policy if exists reviews_remove on public.reviews;

create policy reviews_read on public.reviews
  for select using (true);

create policy reviews_add on public.reviews
  for insert with check (true);

create policy reviews_remove on public.reviews
  for delete to authenticated using (is_admin());

-- 5) حماية حقول الموافقة، الملكية، الباقة، والتوثيق
create or replace function public.guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  if current_setting('role', true) = 'service_role' or is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.approved := false;
    new.views := 0;
    new.clicks := 0;
    new.data := new.data || '{"plan":"مجاني","verified":false}'::jsonb;
  else
    new.approved := old.approved;
    new.owner := old.owner;
    new.views := old.views;
    new.clicks := old.clicks;
    new.data := new.data || jsonb_build_object(
      'plan', coalesce(old.data->'plan', '"مجاني"'::jsonb),
      'verified', coalesce(old.data->'verified', 'false'::jsonb)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists guard on public.listings;
create trigger guard
  before insert or update on public.listings
  for each row execute function public.guard();

-- 6) دالة آمنة لزيادة عدادات المشاهدات والنقرات للزوار
create or replace function public.increment_metric(p_id text, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind = 'view' then
    update public.listings set views = views + 1 where id = p_id and approved = true;
  elsif p_kind = 'click' then
    update public.listings set clicks = clicks + 1 where id = p_id and approved = true;
  end if;
end;
$$;

grant execute on function public.increment_metric(text, text) to anon, authenticated;

-- 7) تخزين الصور مع حدود الخطة المجانية (500 كيلوبايت لكل صورة)
insert into storage.buckets(id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

update storage.buckets
set file_size_limit = 512000,
    allowed_mime_types = array['image/jpeg', 'image/webp', 'image/png']
where id = 'photos';

drop policy if exists upload on storage.objects;
drop policy if exists remove_own_photo on storage.objects;

create policy upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy remove_own_photo on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));


-- تفعيل وتأمين جدولي «أسعار اليوم» و«طلبات البلد» على Supabase (النسخة المشددة RLS)
-- يُنفّذ مرة واحدة في SQL Editor

create table if not exists public.daily_prices (
  id text primary key,
  item text not null check (char_length(item) between 1 and 80),
  unit text not null check (char_length(unit) between 1 and 30),
  price numeric not null check (price > 0 and price < 100000),
  source_shop text not null default '' check (char_length(source_shop) <= 80),
  village text not null default 'الصوة' check (char_length(village) <= 60),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users on delete set null
);

create table if not exists public.requests (
  id text primary key,
  title text not null check (char_length(title) between 3 and 160),
  category text not null default 'عام' check (char_length(category) <= 80),
  village text not null default 'الصوة' check (char_length(village) <= 60),
  phone text not null check (char_length(phone) between 7 and 20),
  note text not null default '' check (char_length(note) <= 300),
  author_name text not null default 'أهل البلد' check (char_length(author_name) <= 80),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  owner uuid references auth.users on delete set null
);

alter table public.daily_prices enable row level security;
alter table public.requests enable row level security;

drop policy if exists prices_read on public.daily_prices;
drop policy if exists prices_write on public.daily_prices;
drop policy if exists prices_update on public.daily_prices;
create policy prices_read on public.daily_prices for select using (true);
create policy prices_write on public.daily_prices for insert to authenticated with check (true);
create policy prices_update on public.daily_prices for update to authenticated using (true) with check (true);

drop policy if exists req_read on public.requests;
drop policy if exists req_add on public.requests;
drop policy if exists req_close on public.requests;
create policy req_read on public.requests for select using (true);
create policy req_add on public.requests for insert to anon, authenticated with check (status = 'open');
create policy req_close on public.requests for update to authenticated using (owner = auth.uid() or is_admin()) with check (status in ('open','closed'));

revoke all on public.daily_prices from anon, authenticated;
revoke all on public.requests from anon, authenticated;
grant select on public.daily_prices to anon;
grant select, insert, update on public.daily_prices to authenticated;
grant select, insert on public.requests to anon;
grant select, insert, update on public.requests to authenticated;


-- =====================================================================
-- إصلاحات الأمان والعدادات لمنصة جارك (garak-fix.sql)
-- يُنفّذ مرة واحدة في SQL Editor داخل Supabase
-- يعالج:
--   1) إصلاح دالة guard() لكي تعمل عدادات المشاهدات والنقرات فعلياً
--   2) اعتماد الأنشطة المبدئية (seed) عند إدخالها من SQL Editor
--   3) قصر تعديل «أسعار اليوم» على المشرف فقط
--   4) حماية التقييمات وطلبات البلد من الإغراق (تسجيل دخول + موافقة المشرف)
-- =====================================================================

-- 1) تحديث دالة الحماية guard() ودالة increment_metric()
create or replace function public.guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  is_trusted boolean;
  is_metric_bump boolean;
begin
  is_trusted := (
    current_user in ('postgres', 'supabase_admin')
    or current_setting('role', true) = 'service_role'
    or is_admin()
  );
  is_metric_bump := (current_setting('app.garak_metric_bump', true) = '1');

  -- عند زيادة عداد المشاهدات أو النقرات فقط، لا نغيّر باقي الحقول ولا نُلغي الزيادة
  if tg_op = 'UPDATE' and is_metric_bump then
    new.approved := old.approved;
    new.owner := old.owner;
    new.data := old.data;
    new.updated_at := old.updated_at;
    return new;
  end if;

  new.updated_at := now();
  if is_trusted then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.approved := false;
    new.views := 0;
    new.clicks := 0;
    new.data := new.data || '{"plan":"مجاني","verified":false}'::jsonb;
  else
    new.approved := old.approved;
    new.owner := old.owner;
    new.views := old.views;
    new.clicks := old.clicks;
    new.data := new.data || jsonb_build_object(
      'plan', coalesce(old.data->'plan', '"مجاني"'::jsonb),
      'verified', coalesce(old.data->'verified', 'false'::jsonb)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists guard on public.listings;
create trigger guard
  before insert or update on public.listings
  for each row execute function public.guard();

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

-- 3) قصر إضافة وتعديل أسعار اليوم على المشرف فقط
drop policy if exists prices_read on public.daily_prices;
drop policy if exists prices_write on public.daily_prices;
drop policy if exists prices_update on public.daily_prices;
drop policy if exists prices_delete on public.daily_prices;

create policy prices_read on public.daily_prices
  for select using (true);

create policy prices_write on public.daily_prices
  for insert to authenticated
  with check (is_admin());

create policy prices_update on public.daily_prices
  for update to authenticated
  using (is_admin())
  with check (is_admin());

create policy prices_delete on public.daily_prices
  for delete to authenticated
  using (is_admin());

revoke all on public.daily_prices from anon, authenticated;
grant select on public.daily_prices to anon, authenticated;
grant insert, update, delete on public.daily_prices to authenticated;

-- 4) حماية التقييمات: اشتراط تسجيل الدخول + موافقة المشرف قبل الظهور
alter table public.reviews
  add column if not exists approved boolean not null default false;

drop policy if exists reviews_read on public.reviews;
drop policy if exists reviews_add on public.reviews;
drop policy if exists reviews_approve on public.reviews;
drop policy if exists reviews_remove on public.reviews;

create policy reviews_read on public.reviews
  for select using (approved or is_admin());

create policy reviews_add on public.reviews
  for insert to authenticated
  with check (approved = false);

create policy reviews_approve on public.reviews
  for update to authenticated
  using (is_admin())
  with check (is_admin());

create policy reviews_remove on public.reviews
  for delete to authenticated
  using (is_admin());

revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;

-- 5) حماية طلبات البلد (مين عنده؟): اشتراط تسجيل الدخول لمنع الإغراق
drop policy if exists req_read on public.requests;
drop policy if exists req_add on public.requests;
drop policy if exists req_close on public.requests;

create policy req_read on public.requests
  for select using (true);

create policy req_add on public.requests
  for insert to authenticated
  with check (status = 'open' and owner = auth.uid());

create policy req_close on public.requests
  for update to authenticated
  using (owner = auth.uid() or is_admin())
  with check (status in ('open', 'closed'));

revoke all on public.requests from anon, authenticated;
grant select on public.requests to anon, authenticated;
grant insert, update on public.requests to authenticated;


-- معرفات آمنة فقط (تمنع حقن أكواد عبر المعرف)
alter table public.listings drop constraint if exists listings_id_safe;
alter table public.listings add constraint listings_id_safe check (id ~ '^[A-Za-z0-9_-]{1,64}$') not valid;
alter table public.daily_prices drop constraint if exists daily_prices_id_safe;
alter table public.daily_prices add constraint daily_prices_id_safe check (id ~ '^[A-Za-z0-9_-]{1,64}$') not valid;
alter table public.requests drop constraint if exists requests_id_safe;
alter table public.requests add constraint requests_id_safe check (id ~ '^[A-Za-z0-9_-]{1,64}$') not valid;
