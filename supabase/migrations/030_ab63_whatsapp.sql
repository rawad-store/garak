-- 030: ضبط واتساب «سوبر ماركت خالد بن الوليد» (ab63) على الرقم اللي أكده صاحب التطبيق
-- الرقم 01122260456 مذكور أصلًا في مصدر النشاط المخزّن (أرقام إضافية)، وphone الأرضي 0553418168 ما يتغيّرش.
-- آمن لإعادة التشغيل.

update public.listings
set data = data || jsonb_build_object('whatsapp', '01122260456'),
    updated_at = now()
where id = 'ab63';

-- تحقق: لازم يرجع whatsapp = 01122260456 و phone زي ما هو
select id,
       data->>'name'     as name,
       data->>'phone'    as call_phone,
       data->>'whatsapp' as whatsapp
from public.listings
where id = 'ab63';
