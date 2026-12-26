-- 014: حد الإغراق لا يحتسب تعديل نشاط موجود (upsert)
create or replace function public.rate_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if tg_table_name = 'listings' then
    if exists (select 1 from public.listings where id = new.id) then return new; end if;
  end if;
  new.created_at := now();
  perform pg_advisory_xact_lock(hashtext(tg_table_name || auth.uid()::text));
  execute format('select count(*) from public.%I where owner = $1 and created_at > now() - $2', tg_table_name)
    into n using auth.uid(), tg_argv[1]::interval;
  if n >= tg_argv[0]::int then raise exception 'وصلت للحد المسموح، حاول لاحقاً'; end if;
  return new;
end $$;
