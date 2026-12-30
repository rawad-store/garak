-- جارك | طلبات ربط النشاط بحساب المالك (claim requests)
-- شغّله مرة واحدة في Supabase → SQL Editor. آمن لو اتشغّل أكثر من مرة.

create table if not exists public.claim_requests (
  id bigint generated always as identity primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid
);

create unique index if not exists claim_requests_one_pending
  on public.claim_requests (listing_id, user_id) where status = 'pending';

create index if not exists claim_requests_pending_idx
  on public.claim_requests (status, created_at desc);

alter table public.claim_requests enable row level security;

drop policy if exists claim_insert_own on public.claim_requests;
create policy claim_insert_own on public.claim_requests
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists claim_read_own_or_admin on public.claim_requests;
create policy claim_read_own_or_admin on public.claim_requests
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists claim_admin_update on public.claim_requests;
create policy claim_admin_update on public.claim_requests
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists claim_admin_delete on public.claim_requests;
create policy claim_admin_delete on public.claim_requests
  for delete to authenticated
  using (public.is_admin());

-- اعتماد الطلب: يربط النشاط بحساب مقدم الطلب بنفس منطق assign_listing_owner
create or replace function public.approve_claim_request(p_id bigint)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_listing text;
  v_user uuid;
  v_email text;
begin
  if not public.is_admin() then
    return 'غير مصرح — للمشرف فقط';
  end if;

  select listing_id, user_id, email into v_listing, v_user, v_email
  from public.claim_requests
  where id = p_id and status = 'pending';

  if v_listing is null then
    return 'الطلب غير موجود أو تمت معالجته';
  end if;

  update public.listings
  set owner = v_user,
      data = jsonb_set(coalesce(data, '{}'::jsonb), '{ownerClaimed}', 'true'::jsonb),
      updated_at = now()
  where id = v_listing;

  if not found then
    return 'النشاط غير موجود في قاعدة البيانات';
  end if;

  update public.claim_requests
  set status = 'approved', resolved_at = now(), resolved_by = auth.uid()
  where id = p_id;

  return 'OK';
end;
$$;

revoke all on function public.approve_claim_request(bigint) from public, anon;
grant execute on function public.approve_claim_request(bigint) to authenticated;

grant select, insert, update, delete on public.claim_requests to authenticated;
grant usage, select on sequence public.claim_requests_id_seq to authenticated;
