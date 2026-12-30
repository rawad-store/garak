-- جارك | تثبيت أرقام واتساب المؤكدة في قاعدة البيانات (data.whatsapp)
-- شغّله مرة واحدة في Supabase → SQL Editor. آمن لو اتشغّل أكثر من مرة.
-- ملاحظة: عمود phone لا يتغيّر — رقم الاتصال كما هو، والواتساب في whatsapp فقط.

update public.listings set data = jsonb_set(coalesce(data,'{}'::jsonb), '{whatsapp}', '"01212333357"'::jsonb), updated_at = now() where id = 'ab10'; -- كشري الطيب
update public.listings set data = jsonb_set(coalesce(data,'{}'::jsonb), '{whatsapp}', '"01211911061"'::jsonb), updated_at = now() where id = 'ab5';  -- صيدلية د. أشرف محمد عبد القادر
update public.listings set data = jsonb_set(coalesce(data,'{}'::jsonb), '{whatsapp}', '"01212118080"'::jsonb), updated_at = now() where id = 'ab36'; -- مطعم القرش
update public.listings set data = jsonb_set(coalesce(data,'{}'::jsonb), '{whatsapp}', '"01115918469"'::jsonb), updated_at = now() where id = 'ab38'; -- صيدلية مصر
update public.listings set data = jsonb_set(coalesce(data,'{}'::jsonb), '{whatsapp}', '"01280655784"'::jsonb), updated_at = now() where id = 'ab42'; -- هايبر ماركت الأستاذ
update public.listings set data = jsonb_set(coalesce(data,'{}'::jsonb), '{whatsapp}', '"01220991200"'::jsonb), updated_at = now() where id = 'ab76'; -- صيدلية كريم
update public.listings set data = jsonb_set(coalesce(data,'{}'::jsonb), '{whatsapp}', '"01110767100"'::jsonb), updated_at = now() where id = 'ab77'; -- مصنع الإيمان للأعلاف

-- تحقق
select id, data->>'name' as name, data->>'phone' as call_phone, data->>'whatsapp' as whatsapp
from public.listings where id in ('ab5','ab10','ab36','ab38','ab42','ab76','ab77') order by id;
