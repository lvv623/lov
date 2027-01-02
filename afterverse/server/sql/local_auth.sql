-- Nur lokaler Modus ohne Supabase: bildet die Teile von Supabase nach, auf die sich die Migrationen beziehen.
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now());
create table if not exists auth.local_devices (user_id uuid primary key references auth.users (id) on delete cascade, token_hash text not null unique);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
-- Gemietete Datenbanken erlauben keine neuen Rollen. Der Server braucht sie nicht, nur die Rechte-Tests.
exception when insufficient_privilege then null;
end $$;
