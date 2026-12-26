-- 013: إصلاحات المراجعة (شغّله بعد 012)
begin;
create or replace function public.listings_reapprove_on_edit() returns trigger
language plpgsql security definer set search_path = public as $$
declare skip text[] := array['lastActiveAt','active','plan','verified','ownerClaimed',
  'ownerPinHash','ownerSalt','views','clicks','reviews','_cloud','_owner','_approved','approved'];
begin
  if auth.uid() is not null and not public.is_admin() and old.approved
     and (new.data - skip) is distinct from (old.data - skip) then
    new.approved := false;
  end if;
  return new;
end $$;

create or replace function public.expire_plans() returns void
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'للمشرف فقط'; end if;
  if today <= (select free_until from platform_settings) then return; end if;
  update listings l set data = l.data || '{"plan":"مجاني"}' where l.data->>'plan' = 'مميز'
    and not exists (select 1 from subscriptions s where s.kind='listing' and s.target_id=l.id and s.ends >= today);
  update couriers c set plan = 'مجاني' where c.plan = 'مميز'
    and not exists (select 1 from subscriptions s where s.kind='courier' and s.target_id=c.id and s.ends >= today);
end $$;
revoke all on function public.expire_plans() from public, anon;

alter table public.listings add column if not exists created_at timestamptz not null default now() ;
drop trigger if exists rate_guard on public.listings;
create trigger rate_guard before insert on public.listings for each row execute function public.rate_guard('5','1 day');
drop trigger if exists rate_guard on public.couriers;
create trigger rate_guard before insert on public.couriers for each row execute function public.rate_guard('2','1 day');
drop trigger if exists rate_guard on public.courier_reviews;
create trigger rate_guard before insert on public.courier_reviews for each row execute function public.rate_guard('5','1 day');
drop trigger if exists rate_guard on public.found_sightings;
create trigger rate_guard before insert on public.found_sightings for each row execute function public.rate_guard('10','1 day');
commit;
