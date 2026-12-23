-- مرة واحدة بعد setup.sql إذا كنت أدخلت بيانات seed من قبل
update public.listings set approved = true, data = jsonb_set(data,'{verified}','false')
where id in (select 'ab' || g from generate_series(19,38) g);
