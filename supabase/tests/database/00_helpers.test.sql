-- Funkcje pomocnicze testów RLS. Ten plik jest celowo BEZ rollbacku: schemat `tests` zostaje dla kolejnych
-- plików (pg_prove uruchamia je alfabetycznie). Lokalna baza i tak jest resetowana (`supabase db reset`).

create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Konto z rokiem urodzenia i oświadczeniem 16+ (jak rejestracja e-mailem). p_birth_year null = logowanie Apple/Google.
create or replace function tests.create_user(p_email text, p_birth_year integer default 1990)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
  values (
    v_id,
    p_email,
    case when p_birth_year is null then jsonb_build_object('display_name', split_part(p_email, '@', 1))
         else jsonb_build_object('birth_year', p_birth_year, 'age_confirmed', true,
                                 'display_name', split_part(p_email, '@', 1)) end,
    '{}'::jsonb
  );
  return v_id;
end;
$$;

create or replace function tests.make_admin(p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'
  where email = p_email;
$$;

create or replace function tests.user_id(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where email = p_email;
$$;

-- Przełącza na rolę authenticated z JWT użytkownika (sub, email, app_metadata) do końca transakcji.
create or replace function tests.authenticate_as(p_email text)
returns void
language plpgsql
as $$
declare
  v_user auth.users;
begin
  execute 'reset role';
  select * into v_user from auth.users where email = p_email;
  if v_user.id is null then
    raise exception 'test user % not found', p_email;
  end if;
  perform set_config('request.jwt.claims', json_build_object(
    'sub', v_user.id, 'email', v_user.email, 'role', 'authenticated',
    'app_metadata', coalesce(v_user.raw_app_meta_data, '{}'::jsonb))::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.authenticate_as_anon()
returns void
language plpgsql
as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;

-- Powrót do roli serwera (postgres) — do przygotowania danych z pominięciem RLS.
create or replace function tests.clear_authentication()
returns void
language plpgsql
as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Zaproszenia trenera są od 20261103180000 zamknięte dla klienta (RPC tylko dla serwera do czasu modułu trenera).
-- Testy wołają te same RPC jako serwer z JWT wskazanego użytkownika, więc logika tokenu, wieku i adresu jest dalej
-- sprawdzana. Po wywołaniu wraca poprzedni JWT (bieżąca rola się nie zmienia).
create or replace function tests.invite_coach(
  p_athlete_email text, p_coach_email text, p_permissions public.coach_permission[] default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev text := current_setting('request.jwt.claims', true);
  v_user auth.users;
  v_token text;
begin
  select * into v_user from auth.users where email = p_athlete_email;
  perform set_config('request.jwt.claims', json_build_object(
    'sub', v_user.id, 'email', v_user.email, 'role', 'authenticated',
    'app_metadata', coalesce(v_user.raw_app_meta_data, '{}'::jsonb))::text, true);
  if p_permissions is null then
    select i.token into v_token from public.create_coach_invite(p_coach_email) i;
  else
    select i.token into v_token from public.create_coach_invite(p_coach_email, p_permissions) i;
  end if;
  perform set_config('request.jwt.claims', coalesce(v_prev, ''), true);
  return v_token;
end;
$$;

create or replace function tests.accept_invite(p_coach_email text, p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev text := current_setting('request.jwt.claims', true);
  v_user auth.users;
  v_id uuid;
begin
  select * into v_user from auth.users where email = p_coach_email;
  perform set_config('request.jwt.claims', json_build_object(
    'sub', v_user.id, 'email', v_user.email, 'role', 'authenticated',
    'app_metadata', coalesce(v_user.raw_app_meta_data, '{}'::jsonb))::text, true);
  v_id := public.accept_coach_invite(p_token);
  perform set_config('request.jwt.claims', coalesce(v_prev, ''), true);
  return v_id;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

select plan(6);
select has_function('tests', 'create_user', array['text', 'integer']);
select has_function('tests', 'authenticate_as', array['text']);
select has_function('tests', 'authenticate_as_anon', array[]::text[]);
select has_function('tests', 'clear_authentication', array[]::text[]);
select has_function('tests', 'invite_coach', array['text', 'text', 'public.coach_permission[]']);
select has_function('tests', 'accept_invite', array['text', 'text']);
select * from finish();

-- Zgody art. 9 (zdrowie i żywienie) dla użytkownika testowego — baza wymaga ich do zapisu danych zdrowotnych.
create or replace function tests.grant_consents(p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.consents (user_id, purpose, granted, document_version, text_hash, channel)
  select u.id, p, true, 'test', repeat('0', 64), 'web'
  from auth.users u, unnest(array['health_data', 'nutrition_data']::public.consent_purpose[]) p
  where u.email = p_email;
$$;
