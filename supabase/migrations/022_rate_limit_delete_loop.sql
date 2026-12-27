-- 022: يمنع تجاوز حد النشر بالحذف ثم إعادة النشر (العروض الخاطفة و«لقيناها»). بعد 021.
begin;
create table if not exists public.rate_events (
  owner uuid not null, tbl text not null, created_at timestamptz not null default now()
);
create index if not exists rate_events_idx on public.rate_events (owner, tbl, created_at);
alter table public.rate_events enable row level security;
revoke all on public.rate_events from anon, authenticated;

create or replace function public.rate_log_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  perform pg_advisory_xact_lock(hashtext(tg_table_name || auth.uid()::text));
  select count(*) into n from public.rate_events
   where owner = auth.uid() and tbl = tg_table_name and created_at > now() - tg_argv[1]::interval;
  if n >= tg_argv[0]::int then raise exception 'وصلت للحد المسموح، حاول لاحقاً'; end if;
  return new;
end $$;

create or replace function public.rate_log_add() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    insert into public.rate_events(owner, tbl) values (auth.uid(), tg_table_name);
  end if;
  return null;
end $$;

drop trigger if exists zz_rate_log_check on public.found_sightings;
create trigger zz_rate_log_check before insert on public.found_sightings for each row execute function public.rate_log_check('10', '1 day');
drop trigger if exists zz_rate_log_add on public.found_sightings;
create trigger zz_rate_log_add after insert on public.found_sightings for each row execute function public.rate_log_add();

drop trigger if exists zz_rate_log_check on public.flash_deals;
create trigger zz_rate_log_check before insert on public.flash_deals for each row execute function public.rate_log_check('5', '1 day');
drop trigger if exists zz_rate_log_add on public.flash_deals;
create trigger zz_rate_log_add after insert on public.flash_deals for each row execute function public.rate_log_add();
commit;
