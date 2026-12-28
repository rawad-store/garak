\set ON_ERROR_STOP on
create or replace function public.t_denied(q text) returns void language plpgsql as $$
begin begin execute q; exception when others then raise notice 'PASS blocked: %', sqlerrm; return; end;
  raise exception 'FAIL allowed: %', q; end $$;
create or replace function public.t_ok(c boolean, m text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FAIL %', m; end if; raise notice 'PASS %', m; end $$;
insert into admins values ('00000000-0000-0000-0000-00000000000a');
insert into listings(id,owner,data,approved) values('l-shop','00000000-0000-0000-0000-00000000000b','{"name":"محل","hours":"9-5","items":[{"name":"عيش","price":"1"}]}',true);

set role authenticated; set request.sub='00000000-0000-0000-0000-00000000000c';
select t_denied($q$insert into flash_deals(id,biz_name,title,expires_at) values('f1','صيدلية','وهمي',now()+interval '1 day')$q$);
select t_denied($q$insert into flash_deals(id,listing_id,biz_name,title,expires_at) values('f2','l-shop','صيدلية','وهمي',now()+interval '1 day')$q$);
do $$ begin for i in 1..5 loop insert into listings(id,owner,data) values('s'||i,auth.uid(),'{"name":"x"}'); delete from listings where id='s'||i; end loop; end $$;
select t_denied($q$insert into listings(id,owner,data) values('s6',auth.uid(),'{"name":"x"}')$q$);
insert into reviews(listing_id,author,stars,text) values('l-shop','فاعل',5,'ممتاز');

set request.sub='00000000-0000-0000-0000-00000000000b';
insert into flash_deals(id,listing_id,biz_name,title,expires_at) values('ok1','l-shop','محل','خصم',now()+interval '1 day');
update listings set data = data || '{"hours":"9-10","items":[{"name":"عيش","price":"2"}]}' where id='l-shop';
select t_ok((select approved from listings where id='l-shop'),'hours/price edit stays visible');
insert into listings(id,owner,data) values('l-shop',auth.uid(),'{"name":"محل","hours":"9-10","items":[{"name":"عيش","price":"3"}]}') on conflict (id) do update set data=excluded.data;
select t_ok((select approved from listings where id='l-shop'),'owner upsert works and stays visible');
reset role;
select t_ok(listing_review_view('{"items":[]}') <> listing_review_view('{"items":"x"}'),'broken items needs review');
select t_ok(listing_review_view('{"hours":"9"}') <> listing_review_view('{"hours":"حوّل 010 1234 5678"}'),'phone in hours needs review');
select t_ok(listing_review_view('{"items":[{"price":"5"}]}') <> listing_review_view('{"items":[{"price":"www.x.com"}]}'),'link in price needs review');
select t_ok(listing_review_view('{"hours":"10-12 و 14-22"}') = listing_review_view('{"hours":"9"}'),'normal hours are minor');
set role authenticated; set request.sub='00000000-0000-0000-0000-00000000000b';
update listings set data = data || '{"name":"اسم آخر"}' where id='l-shop';
select t_ok(not (select approved from listings where id='l-shop'),'name change needs review');
update listings set first_approved_at = null where id='l-shop';
select t_ok((select first_approved_at is not null from listings where id='l-shop'),'first_approved_at protected');

set role anon; set request.sub=''; set request.headers='{"cf-connecting-ip":"1.1.1.1"}';
select t_denied($q$select owner from reviews$q$);
select t_denied($q$select owner from courier_reviews$q$);
select t_denied($q$select * from metric_hits$q$);
reset role; update listings set approved=true where id='l-shop'; update reviews set approved=true; set role anon;
select t_ok((select count(*)=1 from reviews),'public still reads approved reviews');
select count(increment_metric('l-shop','view')) from generate_series(1,500);
set request.headers='{"cf-connecting-ip":"2.2.2.2"}';
select count(increment_metric('l-shop','view')) from generate_series(1,500);
select t_ok((select views=2 from listings where id='l-shop'),'one view per visitor per hour');

reset role;
insert into listings(id,owner,data,approved) values('ab99','00000000-0000-0000-0000-00000000000a','{"plan":"مميز","ownerClaimed":false,"items":[{"name":"a","desc":"تقييم 4.3/5 من 14 مراجعة"}]}',true);
\i ../migrations/024_abuse_fixes.sql
select t_ok((select data->>'plan'='مجاني' and data->'items'->0->>'desc'='' from listings where id='ab99'),'seed cleanup, 024 re-runnable');
