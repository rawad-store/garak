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
