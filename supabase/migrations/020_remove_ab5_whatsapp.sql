-- جارك | حذف رقم واتساب صيدلية د. أشرف (ab5) — الرقم غير مؤكد على خرائط Google ولا على أي مصدر منشور
-- شغّله مرة واحدة في Supabase → SQL Editor. آمن لو اتشغّل أكثر من مرة.
-- ملاحظة: عمود phone لا يتغيّر — الأرقام الأرضية/الموبايل كما هي.

update public.listings
set data = data - 'whatsapp',
    updated_at = now()
where id = 'ab5';

-- تحقق: لازم يرجّع whatsapp = null و phone زي ما هو
select id,
       data->>'name'     as name,
       data->>'phone'    as call_phone,
       data->>'whatsapp' as whatsapp
from public.listings
where id = 'ab5';
