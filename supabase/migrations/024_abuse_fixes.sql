-- 024: إصلاحات إساءة الاستخدام والخصوصية. يُنفّذ بعد 022، وآمن لإعادة التشغيل.
begin;

-- 1) العرض الخاطف لغير المشرف: نشاط معتمد يملكه الناشر
create or replace function public.flash_owner_check() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() and not exists (
    select 1 from public.listings l where l.id = new.listing_id and l.owner = auth.uid() and l.approved) then
    raise exception 'اختر نشاطاً معتمداً تملكه لنشر العرض';
  end if;
  return new;
end $$;

-- 2) المواعيد وأسعار الأصناف (نص قصير) لا تُخفي النشاط
-- نص قصير بلا روابط ولا أرقام هواتف
create or replace function public.listing_minor_text(t text, max_len int) returns boolean
language sql immutable as $$
  select length(coalesce(t,'')) <= max_len
    and coalesce(t,'') !~* '(https?|www\.|\.(com|net|org|me|ly)\M)'
    and regexp_replace(coalesce(t,''), '[ ._()+-]', '', 'g') !~ '[0-9٠-٩]{10,}'
$$;

create or replace function public.listing_review_view(d jsonb) returns jsonb
language sql immutable as $$
  select (d - array['lastActiveAt','active','plan','verified','ownerClaimed','ownerPinHash','ownerSalt',
      'views','clicks','reviews','_cloud','_owner','_approved','approved','open24h','hours_json','hours','items'])
    || jsonb_build_object('hours_json', case when public.listing_minor_text(d->>'hours_json', 800) then '' else d->>'hours_json' end)
    || jsonb_build_object(
      'hours', case when public.listing_minor_text(d->>'hours', 80) then '' else d->>'hours' end,
      'items', case when jsonb_typeof(d->'items') = 'array' then coalesce((
          select jsonb_agg(case when jsonb_typeof(e) = 'object' and coalesce(jsonb_typeof(e->'price'), 'string') in ('string','number')
                                 and public.listing_minor_text(e->>'price', 30)
                                then e - 'price' else e end)
          from jsonb_array_elements(d->'items') e), '[]'::jsonb)
        else coalesce(d->'items', '[]'::jsonb) end)
$$;

create or replace function public.listings_reapprove_on_edit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() and old.approved
     and public.listing_review_view(new.data) is distinct from public.listing_review_view(old.data) then
    new.approved := false;
  end if;
  return new;
end $$;

-- 3) تاريخ أول اعتماد (حتى لا يتكرر إشعار «نشاط جديد»)
alter table public.listings add column if not exists first_approved_at timestamptz;
alter table public.listings disable trigger user;
update public.listings set first_approved_at = now() where approved and first_approved_at is null;
alter table public.listings enable trigger user;

create or replace function public.listings_first_approved() returns trigger
language plpgsql set search_path = public as $$
begin
  new.first_approved_at := case when tg_op = 'UPDATE' then old.first_approved_at end;
  if new.approved and new.first_approved_at is null then new.first_approved_at := now(); end if;
  return new;
end $$;
drop trigger if exists zzz_first_approved on public.listings;
create trigger zzz_first_approved before insert or update on public.listings
  for each row execute function public.listings_first_approved();

-- 4) الحد اليومي لا يُتجاوز بالحذف ثم الإضافة
create or replace function public.rate_log_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_table_name = 'listings' then
    if exists (select 1 from public.listings where id = new.id and owner = auth.uid()) then return new; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext(tg_table_name || auth.uid()::text));
  select count(*) into n from public.rate_events
   where owner = auth.uid() and tbl = tg_table_name and created_at > now() - tg_argv[1]::interval;
  if n >= tg_argv[0]::int then raise exception 'وصلت للحد المسموح، حاول لاحقاً'; end if;
  return new;
end $$;

do $$
declare r record;
begin
  for r in select * from (values ('listings','5'), ('couriers','2'), ('courier_reviews','5')) v(t, n) loop
    execute format('drop trigger if exists zz_rate_log_check on public.%I', r.t);
    execute format('create trigger zz_rate_log_check before insert on public.%I for each row execute function public.rate_log_check(%L, %L)', r.t, r.n, '1 day');
    execute format('drop trigger if exists zz_rate_log_add on public.%I', r.t);
    execute format('create trigger zz_rate_log_add after insert on public.%I for each row execute function public.rate_log_add()', r.t);
  end loop;
end $$;

-- 5) عدادات: مرة لكل زائر/نشاط/ساعة، وبسقف 200 للنشاط في الساعة
create table if not exists public.metric_hits (
  listing_id text not null, kind text not null, visitor text not null, bucket timestamptz not null,
  primary key (listing_id, kind, bucket, visitor));
alter table public.metric_hits enable row level security;
revoke all on public.metric_hits from anon, authenticated;

create or replace function public.increment_metric(p_id text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  v_who text := md5(coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), auth.uid()::text, 'unknown'));
  v_hour timestamptz := date_trunc('hour', now());
  n int;
begin
  if p_kind not in ('view','click') then return; end if;
  if not exists (select 1 from public.listings where id = p_id and approved) then return; end if;
  if (select count(*) from public.metric_hits where listing_id = p_id and kind = p_kind and bucket = v_hour) >= 200 then return; end if;
  insert into public.metric_hits values (p_id, p_kind, v_who, v_hour) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return; end if;
  if random() < 0.01 then delete from public.metric_hits where bucket < now() - interval '2 days'; end if;
  perform set_config('app.garak_metric_bump', '1', true);
  if p_kind = 'view' then update public.listings set views = views + 1 where id = p_id;
  else update public.listings set clicks = clicks + 1 where id = p_id; end if;
end $$;

-- 6) إخفاء معرّف حساب كاتب التقييم
revoke select on public.reviews, public.courier_reviews from anon, authenticated;
grant select (id, listing_id, author, stars, text, created_at, approved) on public.reviews to anon, authenticated;
grant select (id, courier_id, order_id, author, stars, text, created_at, approved) on public.courier_reviews to anon, authenticated;

-- 7) الأنشطة المبدئية غير المستلمة: بلا باقة مدفوعة وبلا تقييمات منقولة
update public.listings l set data = l.data
  || case when not exists (select 1 from public.subscriptions s where s.kind = 'listing' and s.target_id = l.id)
          then '{"plan":"مجاني"}'::jsonb else '{}'::jsonb end
  || case when jsonb_typeof(l.data->'items') = 'array' then jsonb_build_object('items', coalesce((
       select jsonb_agg(case when e ? 'desc' then jsonb_set(e, '{desc}', to_jsonb(btrim(regexp_replace(e->>'desc',
         'تقييم [0-9.]+/5 من [0-9]+ (مراجعة|مراجعات|تقييم)( على Google)?', '', 'g'), ' •-—،'))) else e end)
       from jsonb_array_elements(l.data->'items') e), '[]'::jsonb)) else '{}'::jsonb end
where l.id ~ '^ab[0-9]+$' and coalesce(l.data->>'ownerClaimed', 'false') = 'false';

commit;
