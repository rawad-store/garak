-- 020: يمنع المندوب من تغيير اسمه/هاتفه أثناء توصيلة جارية (بعد 018)
-- السبب: التغيير يلغي الاعتماد، فيفقد المندوب الوصول للطلب ولا يستطيع تأكيد تسليمه.
begin;
create or replace function public.couriers_reapprove() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and (new.name is distinct from old.name or new.phone is distinct from old.phone) then
    if exists (select 1 from public.delivery_orders o
               where o.courier_id = old.id and o.status in ('accepted','on_the_way')) then
      raise exception 'أنهِ الطلبات الجارية أولاً قبل تغيير الاسم أو رقم الهاتف';
    end if;
    new.approved := false;
  end if;
  return new;
end $$;
commit;
