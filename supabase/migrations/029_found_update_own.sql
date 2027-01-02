-- 029: صاحب كارت «لقيناها» يقدر يحدّث حالته (تأكيد التوفر / خلص) على نفس الصف
-- ليه؟ قبل كده مفيش صلاحية UPDATE ولا grant على الجدول، فكان الكلاينت بيعمل صف جديد كل مرة:
--   * الكارت بيتكرر في القاعدة، واللينك القديم يفضل بيقول «متاح» بعد «خلص»
--   * كل تحديث كان بيعمل إشعار بثّ ويستهلك سقف بث المحل (بثّين/24 ساعة)
-- يُنفّذ بعد 025. آمن لإعادة التشغيل.

begin;

grant update on public.found_sightings to authenticated;

drop policy if exists found_update_own on public.found_sightings;
create policy found_update_own on public.found_sightings for update to authenticated
  using (owner = auth.uid())
  with check (owner = auth.uid());

-- حارس: صاحب الكارت ما يقدرش يغيّر الملكية ولا الاعتماد، وتعديل نص الكارت بيرجّعه للمراجعة
create or replace function public.found_update_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  new.owner := old.owner;
  new.approved := old.approved;
  if new.item is distinct from old.item
     or new.shop is distinct from old.shop
     or new.village is distinct from old.village then
    new.approved := false;
  end if;
  return new;
end $$;

drop trigger if exists zzz_found_update_guard on public.found_sightings;
create trigger zzz_found_update_guard before update on public.found_sightings
  for each row execute function public.found_update_guard();

commit;

-- تحقق
select polname, polcmd from pg_policy where polrelid = 'public.found_sightings'::regclass order by polname;
