-- إزالة تريجر النشر الفوري القديم إن وُجد حتى لا يتعارض مع تشديد الأمان
drop trigger if exists publish_review on public.reviews;

-- جارك: تشديد الأمان. يُنفّذ في Supabase > SQL Editor بعد setup.sql و delivery-setup.sql
-- لا يحذف أي بيانات. إذا أعدت تشغيل الملفين السابقين فأعد تشغيل هذا الملف بعدهما.
begin;

-- 1) طلبات البلد: الزائر يرى المفتوح خلال 30 يوماً فقط (بدل كل الأرقام للأبد)
drop policy if exists req_read on public.requests;
create policy req_read on public.requests for select using (
  (status = 'open' and created_at > now() - interval '30 days') or owner = auth.uid() or is_admin());

-- 2) التقييمات: ربط كل تقييم بحسابه
alter table public.reviews add column if not exists owner uuid default auth.uid() references auth.users on delete set null;
drop policy if exists reviews_add on public.reviews;
create policy reviews_add on public.reviews for insert to authenticated
  with check (approved = false and owner = auth.uid());

-- 3) حد للإغراق، وتثبيت تاريخ الإنشاء
create or replace function public.rate_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or is_admin() then return new; end if;
  new.created_at := now();
  perform pg_advisory_xact_lock(hashtext(tg_table_name || auth.uid()::text));
  execute format('select count(*) from public.%I where owner = $1 and created_at > now() - $2', tg_table_name)
    into n using auth.uid(), tg_argv[1]::interval;
  if n >= tg_argv[0]::int then raise exception 'وصلت للحد المسموح، حاول لاحقاً'; end if;
  return new;
end $$;
drop trigger if exists rate_guard on public.requests;
create trigger rate_guard before insert on public.requests for each row execute function public.rate_guard('5', '1 day');
drop trigger if exists rate_guard on public.reviews;
create trigger rate_guard before insert on public.reviews for each row execute function public.rate_guard('5', '1 day');
drop trigger if exists rate_guard on public.delivery_orders;
create trigger rate_guard before insert on public.delivery_orders for each row execute function public.rate_guard('10', '1 hour');

-- 4) صاحب الطلب يغلقه فقط، ولا يغيّر محتواه أو ملكيته
create or replace function public.requests_lock() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null or is_admin() then return new; end if;
  old.status := new.status;
  return old;
end $$;
drop trigger if exists requests_lock on public.requests;
create trigger requests_lock before update on public.requests for each row execute function public.requests_lock();

-- 5) التوصيل: الإسناد لمندوب معتمد فقط
drop policy if exists orders_add on public.delivery_orders;
create policy orders_add on public.delivery_orders for insert to authenticated with check (
  owner = auth.uid() and status = 'new' and (courier_id is null
  or exists (select 1 from public.couriers c where c.id = courier_id and c.approved)));

-- المندوب الملغى اعتماده لا يرى بيانات العملاء
drop policy if exists orders_read on public.delivery_orders;
create policy orders_read on public.delivery_orders for select to authenticated using (
  owner = auth.uid() or is_admin()
  or exists (select 1 from public.couriers c where c.id = courier_id and c.owner = auth.uid() and c.approved));

-- الحالة تتقدم للأمام فقط (تمنع تكرار delivered لتضخيم العداد)
create or replace function public.orders_forward() returns trigger
language plpgsql set search_path = public as $$
declare steps text[] := array['new','accepted','on_the_way','delivered'];
begin
  if auth.uid() is null or is_admin() or new.status = old.status then return new; end if;
  if old.status in ('delivered','cancelled')
     or (new.status <> 'cancelled' and array_position(steps, new.status) < array_position(steps, old.status)) then
    raise exception 'لا يمكن إرجاع حالة الطلب';
  end if;
  return new;
end $$;
drop trigger if exists zz_orders_forward on public.delivery_orders;
create trigger zz_orders_forward before update on public.delivery_orders for each row execute function public.orders_forward();

commit;
