-- 028: تنظيف المفاتيح الداخلية من بيانات الأنشطة
-- _saveFailed / _saveFailedAt / _saveErrMsg كانت بتتحفظ مع النشاط في السحابة (خطأ في دالة clean في cloud.js)
-- النتيجة: بيانات زايدة بتتحمّل لكل زائر (~10%)، وأي نشاط فيه _saveFailed=true بيبقى عالق بصمت.
-- آمن لإعادة التشغيل. شغّله مرة واحدة في Supabase → SQL Editor.

update public.listings
set data = data - '_saveFailed' - '_saveFailedAt' - '_saveErrMsg',
    updated_at = now()
where data ?| array['_saveFailed','_saveFailedAt','_saveErrMsg'];

-- تحقق: لازم يرجع صفر
select count(*) as rows_with_internal_keys
from public.listings
where data ?| array['_saveFailed','_saveFailedAt','_saveErrMsg'];
