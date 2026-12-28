-- للتشغيل على Postgres محلي فقط (يتوقف على Supabase عند create schema auth)
do $$ begin create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role supabase_admin nologin superuser; exception when duplicate_object then null; end $$;
create schema auth; create schema extensions; create schema storage;
create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.sub', true),'')::uuid $$;
grant usage on schema auth, public, extensions to anon, authenticated, service_role;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id serial, bucket_id text, name text);
create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n,'/') $$;
create publication supabase_realtime;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','admin@x'),('00000000-0000-0000-0000-00000000000b','shop@x'),('00000000-0000-0000-0000-00000000000c','rnd@x');
