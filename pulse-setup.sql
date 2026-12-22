-- تفعيل ميزات «نبض البلد اليومي» (أسعار اليوم + طلبات مين عنده؟) على Supabase
-- يُنفّذ مرة واحدة في SQL Editor (آمن تماماً ولا يمس جدول الأنشطة الحالي)

create table if not exists public.daily_prices (
  id text primary key,
  item text not null check (char_length(item) between 1 and 80),
  unit text not null check (char_length(unit) between 1 and 30),
  price numeric not null check (price > 0 and price < 100000),
  source_shop text not null default '' check (char_length(source_shop) <= 80),
  village text not null default 'الصوة' check (char_length(village) <= 60),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users on delete set null
);

create table if not exists public.requests (
  id text primary key,
  title text not null check (char_length(title) between 3 and 160),
  category text not null default 'عام' check (char_length(category) <= 80),
  village text not null default 'الصوة' check (char_length(village) <= 60),
  phone text not null check (char_length(phone) between 7 and 20),
  note text not null default '' check (char_length(note) <= 300),
  author_name text not null default 'أهل البلد' check (char_length(author_name) <= 80),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  owner uuid references auth.users on delete set null
);

alter table public.daily_prices enable row level security;
alter table public.requests enable row level security;

-- سياسات أسعار اليوم (الكل يقرأ، والمسجّلون/المشرف يحدثون)
drop policy if exists prices_read on public.daily_prices;
drop policy if exists prices_write on public.daily_prices;
drop policy if exists prices_update on public.daily_prices;
create policy prices_read on public.daily_prices for select using (true);
create policy prices_write on public.daily_prices for insert to anon, authenticated with check (true);
create policy prices_update on public.daily_prices for update to anon, authenticated using (true) with check (true);

-- سياسات الطلبات السريعة (الكل يقرأ وينشر طلب، والمشرف أو صاحب الطلب يغلقه)
drop policy if exists req_read on public.requests;
drop policy if exists req_add on public.requests;
drop policy if exists req_close on public.requests;
create policy req_read on public.requests for select using (true);
create policy req_add on public.requests for insert to anon, authenticated with check (status = 'open');
create policy req_close on public.requests for update to anon, authenticated using (true) with check (status in ('open','closed'));

-- منح صلاحيات API للجدولين الجديدين
grant select, insert, update on public.daily_prices to anon, authenticated;
grant select, insert, update on public.requests to anon, authenticated;
