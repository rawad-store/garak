-- دالة تسليم ملكية أي نشاط تجاري إلى حساب صاحبه بالبريد الإلكتروني (للمشرف فقط)
-- تُنفّذ مرة واحدة في Supabase SQL Editor (آمنة إذا شُغّلت أكثر من مرة)
create or replace function public.assign_listing_owner(p_listing_id text, p_email text)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid;
begin
  if not public.is_admin() then
    return 'غير مصرح — للمشرف فقط';
  end if;

  select id into v_uid
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;

  if v_uid is null then
    return 'لا يوجد حساب مسجل بهذا البريد الإلكتروني بعد';
  end if;

  update public.listings
  set owner = v_uid,
      data = jsonb_set(data, '{ownerClaimed}', 'true'::jsonb)
  where id = p_listing_id;

  if not found then
    return 'النشاط غير موجود في قاعدة البيانات';
  end if;

  return 'OK';
end;
$$;

revoke all on function public.assign_listing_owner(text, text) from public, anon;
grant execute on function public.assign_listing_owner(text, text) to authenticated;
