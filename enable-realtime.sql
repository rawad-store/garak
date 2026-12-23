-- تفعيل الإشعارات الفورية (Realtime) لجدول التقييمات على Supabase
-- يُنفّذ مرة واحدة داخل SQL Editor (آمن إذا شُغّل أكثر من مرة)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reviews'
  ) then
    alter publication supabase_realtime add table public.reviews;
  end if;
end $$;
