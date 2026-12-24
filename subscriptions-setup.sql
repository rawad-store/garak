-- جارك: الفترة المجانية والاشتراكات. يُنفّذ بعد setup.sql و delivery-setup.sql (آمن عند إعادة التشغيل)
begin;
create table if not exists public.platform_settings(
  id boolean primary key default true check (id),
  free_until date not null default '2027-06-30',
  price_featured numeric not null default 100 check (price_featured >= 0));
insert into public.platform_settings default values on conflict do nothing;

create table if not exists public.subscriptions(
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('listing','courier')),
  target_id text not null,
  months int not null check (months between 1 and 24),
  amount numeric not null check (amount >= 0),
  method text not null default '' check (char_length(method) <= 40),
  ends date not null,
  created_at timestamptz not null default now());

alter table public.platform_settings enable row level security;
alter table public.subscriptions enable row level security;
drop policy if exists ps_read on public.platform_settings;
drop policy if exists ps_write on public.platform_settings;
drop policy if exists subs_read on public.subscriptions;
create policy ps_read on public.platform_settings for select using (true);
create policy ps_write on public.platform_settings for update to authenticated using (is_admin()) with check (is_admin());
create policy subs_read on public.subscriptions for select to authenticated using (is_admin());
revoke all on public.platform_settings, public.subscriptions from anon, authenticated;
grant select on public.platform_settings to anon, authenticated;
grant update on public.platform_settings to authenticated;
grant select on public.subscriptions to authenticated;

-- تسجيل دفعة أو منحة (المبلغ 0) وتفعيل «مميز»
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

-- بعد الفترة المجانية: من انتهى اشتراكه يبقى ظاهراً ويعود «مجاني»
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
revoke all on function public.admin_subscribe(text,text,int,numeric,text) from public, anon;
grant execute on function public.admin_subscribe(text,text,int,numeric,text) to authenticated;
revoke all on function public.expire_plans() from public, anon;
grant execute on function public.expire_plans() to authenticated;
commit;
