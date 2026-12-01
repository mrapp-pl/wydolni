-- Wydolni — schemat początkowy (sesja S3, 2026-11-02).
--
-- Zasady (CLAUDE.md, docs/PLAN_DZIALANIA.md § 3.3–3.4, docs/baza-wiedzy/02 i 13):
-- * RLS na KAŻDEJ tabeli w `public`; klient mobilny łączy się z bazą bezpośrednio, więc izolacja jest tutaj.
-- * Id i `created_at` nadaje serwer (trigger `private.enforce_server_defaults` nadpisuje wartości od klienta).
-- * Sortowanie list po `[created_at, id]` (tie-breaker), daty dnia jako `date`.
-- * Dane zdrowotne (tętno, HRV, sen, waga, dieta) nigdy publicznie. Publicznie tylko rekordy i pola jawnie
--   oznaczone przez użytkownika — przez widoki `public_*` z wąską listą kolumn, nigdy przez tabele bazowe.
-- * Dane ze Stravy (`source = 'strava'`) widzi wyłącznie właściciel: nigdy trener, inni użytkownicy, widoki publiczne
--   ani agenci/AI (Strava API Policy pkt 2.3 i 5.3, docs/research/prawo_i_licencje.md § 3.1). Cache ≤ 7 dni.
-- * Tabele dowodowe (`consents`, `legal_events`) są append-only i bez kaskad (pseudonimizacja zamiast kasowania).
-- * Admin = `app_metadata.role = 'admin'` w JWT (ustawia wyłącznie serwer kluczem service_role).
-- * Konta 16+: rok urodzenia + oświadczenie; bez tego nie da się zapisać żadnych danych.
--
-- Migracja tylko dodająca. Rollback: supabase/rollback/20261102120000_initial_schema.down.sql.

-- ============================================================================
-- 0. Schemat pomocniczy (niewystawiony przez API) i typy
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

comment on schema private is
  'Funkcje pomocnicze RLS i triggery. Nie jest w api.schemas, więc nie da się ich wołać przez PostgREST.';

create type public.data_source as enum ('fit', 'gpx', 'manual', 'garmin', 'strava', 'health');
comment on type public.data_source is
  'Źródło danych. strava: tylko dla właściciela, nigdy dla trenera/innych/AI, cache ≤ 7 dni.';

create type public.athlete_level as enum ('A', 'B', 'C');
create type public.profile_public_field as enum ('bio', 'avatar', 'level');
create type public.coach_link_status as enum ('pending', 'active', 'revoked');
create type public.coach_permission as enum (
  'activities',     -- dziennik aktywności i pliki (bez Stravy)
  'plan_read',      -- podgląd planu
  'plan_write',     -- edycja planu i notatka trenera
  'zones_read',     -- strefy i tempa
  'zones_write',    -- dodanie nowej wersji stref
  'races_read',     -- kalendarz startów i wyniki
  'wellness_read'   -- regeneracja (dane zdrowotne) — tylko po jawnym zaznaczeniu przez biegacza
);
create type public.zone_source as enum ('lab_test', 'race', 'field_test', 'calculated', 'manual', 'device');
create type public.activity_sport as enum ('run', 'trail_run', 'treadmill', 'walk', 'hike', 'ride', 'swim', 'strength', 'other');
create type public.stream_format as enum ('fit', 'gpx', 'tcx', 'json');
create type public.training_phase as enum ('base', 'build', 'peak', 'taper', 'race', 'recovery', 'transition');
create type public.plan_day_status as enum ('planned', 'done', 'changed', 'skipped');
create type public.race_priority as enum ('A', 'B', 'C');
create type public.race_status as enum ('planned', 'finished', 'dns', 'dnf');
create type public.meal_type as enum (
  'breakfast', 'second_breakfast', 'lunch', 'dinner', 'snack', 'pre_workout', 'during_workout', 'post_workout'
);
create type public.food_source as enum ('open_food_facts', 'curated', 'user');
create type public.shoe_role as enum ('daily', 'long', 'tempo', 'race', 'trail', 'recovery', 'other');
create type public.shoe_status as enum ('active', 'retired');
create type public.post_status as enum ('draft', 'in_review', 'published', 'rejected', 'archived');
create type public.news_status as enum ('new', 'used', 'discarded');
create type public.agent_kind as enum (
  'news_scout', 'method_researcher', 'shoe_analyst', 'results_chronicler', 'editor', 'controller'
);
create type public.agent_run_status as enum ('running', 'succeeded', 'failed', 'cancelled');
create type public.comment_status as enum ('visible', 'hidden', 'removed');
create type public.report_target as enum ('comment', 'profile', 'post');
create type public.report_reason as enum ('spam', 'abuse', 'illegal', 'privacy', 'misinformation', 'other');
create type public.report_status as enum ('open', 'actioned', 'dismissed');
create type public.consent_purpose as enum (
  'health_data',      -- art. 9 RODO: import i przechowywanie danych z urządzeń (tętno, HRV, sen, waga)
  'nutrition_data',   -- art. 9 RODO: dziennik żywienia
  'profiling',        -- analizy i rekomendacje treningowe
  'ai_features',      -- przyszłe funkcje AI (nigdy na danych ze Stravy)
  'research_stats',   -- anonimowe statystyki
  'marketing_email'   -- newsletter (art. 398 PKE)
);
create type public.consent_channel as enum ('web', 'ios', 'android');
create type public.legal_document as enum ('terms', 'privacy_policy', 'community_rules');
create type public.legal_event_type as enum (
  'document_accepted', 'age_confirmed', 'account_deletion_requested', 'account_deleted',
  'data_export_requested', 'strava_disconnected', 'strava_data_deleted'
);

-- ============================================================================
-- 1. Funkcje pomocnicze
-- ============================================================================

-- Role, z którymi łączy się klient (anon key + JWT użytkownika). service_role i postgres to serwer.
create function private.is_client_role()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('anon', 'authenticated');
$$;

-- Id i created_at nadaje serwer (lekcja 44: wyrocznia istnienia id; lekcja 42: tie-breaker).
create function private.enforce_server_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_client_role() then
    new.id := gen_random_uuid();
    new.created_at := now();
  end if;
  return new;
end;
$$;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Kolumny niezmienialne po zapisie (dla wszystkich ról): argumenty triggera = nazwy kolumn.
create function private.forbid_column_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  col text;
begin
  foreach col in array tg_argv loop
    if (to_jsonb(new) -> col) is distinct from (to_jsonb(old) -> col) then
      raise exception 'column %.% is immutable', tg_table_name, col using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

create function private.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create function private.try_uuid(value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return value::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

-- Rok w strefie Europe/Warsaw (jedna strefa w całym projekcie).
create function private.warsaw_year()
returns integer
language sql
stable
set search_path = ''
as $$
  select extract(year from (now() at time zone 'Europe/Warsaw'))::integer;
$$;

-- ============================================================================
-- 2. Profile i konta 16+
-- ============================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_.]{3,30}$'),
  display_name text check (char_length(display_name) between 1 and 80),
  bio text check (char_length(bio) <= 500),
  avatar_path text,
  -- Tylko rok (minimalizacja danych). Rok nie rozstrzyga wieku co do dnia, dlatego wymagamy też oświadczenia.
  birth_year smallint check (birth_year >= 1900),
  age_confirmed_at timestamptz,
  height_cm smallint check (height_cm between 100 and 250),
  level public.athlete_level,
  locale text not null default 'pl' check (locale in ('pl', 'en')),
  -- Privacy by default (art. 25 ust. 2 RODO): profil prywatny, pola publiczne tylko po zaznaczeniu.
  is_public boolean not null default false,
  public_fields public.profile_public_field[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Profil konta. Publicznie tylko przez widok public_profiles (is_public + public_fields). Konta 16+.';
comment on column public.profiles.birth_year is
  'Rok urodzenia; wymagany (z oświadczeniem 16+) przed zapisem jakichkolwiek danych.';

create function private.check_profile_age()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_year is not null then
    if private.warsaw_year() - new.birth_year < 16 then
      raise exception 'account requires age 16+' using errcode = '23514';
    end if;
    if new.age_confirmed_at is null then
      raise exception 'age declaration (16+) required with birth_year' using errcode = '23514';
    end if;
  end if;
  -- Klient nie wpisuje dowolnej daty oświadczenia: liczy się chwila zapisu.
  if private.is_client_role()
     and new.age_confirmed_at is distinct from (case when tg_op = 'UPDATE' then old.age_confirmed_at end) then
    new.age_confirmed_at := now();
  end if;
  return new;
end;
$$;

create trigger profiles_check_age before insert or update on public.profiles
  for each row execute function private.check_profile_age();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger profiles_immutable before update on public.profiles
  for each row execute function private.forbid_column_changes('id', 'created_at');

-- Profil powstaje razem z kontem. Rejestracja e-mailem przekazuje birth_year i age_confirmed w metadanych;
-- logowanie Apple/Google ich nie ma — wtedy profil bez roku, a dane można zapisywać dopiero po uzupełnieniu.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  year_text text := meta ->> 'birth_year';
begin
  insert into public.profiles (id, display_name, birth_year, age_confirmed_at)
  values (
    new.id,
    nullif(left(trim(meta ->> 'display_name'), 80), ''),
    case when year_text ~ '^\d{4}$' then year_text::smallint end,
    case when meta ->> 'age_confirmed' = 'true' then now() end
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Czy zalogowany użytkownik ma potwierdzony wiek 16+ (warunek zapisu danych).
create function private.age_verified()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.birth_year is not null and p.age_confirmed_at is not null
  );
$$;

-- ============================================================================
-- 3. Trener ↔ biegacz
-- ============================================================================

create table public.coach_links (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  coach_id uuid references public.profiles (id) on delete cascade,
  invited_email text not null check (invited_email = lower(invited_email) and invited_email like '%_@_%'),
  -- Tylko skrót SHA-256 tokenu zaproszenia; czyszczony po przyjęciu (jednorazowy).
  invite_token_hash text,
  status public.coach_link_status not null default 'pending',
  permissions public.coach_permission[] not null
    default '{activities,plan_read,plan_write,zones_read,races_read}',
  expires_at timestamptz,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coach_id is null or coach_id <> athlete_id),
  check (status <> 'active' or coach_id is not null)
);

comment on table public.coach_links is
  'Zaproszenie trener ↔ biegacz. Trener widzi dane biegacza tylko przy status = active i w zakresie permissions.';

create unique index coach_links_one_active_pair
  on public.coach_links (athlete_id, coach_id) where status = 'active';
create unique index coach_links_token_hash on public.coach_links (invite_token_hash)
  where invite_token_hash is not null;
create index coach_links_coach on public.coach_links (coach_id) where status = 'active';
create index coach_links_athlete_created on public.coach_links (athlete_id, created_at desc, id desc);

-- Czy zalogowany użytkownik jest aktywnym trenerem biegacza z danym uprawnieniem.
-- security definer: omija RLS coach_links (brak rekursji), sprawdza wyłącznie auth.uid().
create function private.coach_can(p_athlete uuid, p_permission public.coach_permission)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.coach_links cl
    where cl.athlete_id = p_athlete
      and cl.coach_id = auth.uid()
      and cl.status = 'active'
      and p_permission = any (cl.permissions)
  );
$$;

-- Czy zalogowany użytkownik i p_other są połączeni aktywną relacją (w dowolną stronę).
create function private.is_linked_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.coach_links cl
    where cl.status = 'active'
      and ((cl.athlete_id = auth.uid() and cl.coach_id = p_other)
        or (cl.coach_id = auth.uid() and cl.athlete_id = p_other))
  );
$$;

-- Klient może tylko: biegacz — zmienić permissions albo odwołać; trener — odwołać. Reszta przez funkcje RPC.
create function private.guard_coach_link_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_client_role() then
    return new;
  end if;
  if (new.athlete_id, new.coach_id, new.invited_email, new.invite_token_hash, new.expires_at, new.accepted_at)
     is distinct from
     (old.athlete_id, old.coach_id, old.invited_email, old.invite_token_hash, old.expires_at, old.accepted_at) then
    raise exception 'coach link fields are managed by the server' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if new.status <> 'revoked' or old.status = 'revoked' then
      raise exception 'coach link can only be revoked' using errcode = '42501';
    end if;
    new.revoked_at := now();
    new.invite_token_hash := null;
  end if;
  if new.permissions is distinct from old.permissions and auth.uid() is distinct from old.athlete_id then
    raise exception 'only the athlete changes coach permissions' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger coach_links_guard before update on public.coach_links
  for each row execute function private.guard_coach_link_update();
create trigger coach_links_updated_at before update on public.coach_links
  for each row execute function private.set_updated_at();
create trigger coach_links_immutable before update on public.coach_links
  for each row execute function private.forbid_column_changes('id', 'athlete_id', 'created_at');

-- ============================================================================
-- 4. Trening: katalog, buty, starty, plan, aktywności, strefy
-- ============================================================================

create table public.catalog_units (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{1,3}[0-9]{1,3}$'),
  name text not null,
  category text not null check (category ~ '^[A-Z]{1,3}$'),
  -- Skrót intensywności (E, Q, T10K…). Tempa liczy @wydolni/core z profilu, nie baza.
  intensity text not null,
  phases public.training_phase[] not null default '{}',
  levels public.athlete_level[] not null default '{}',
  purpose text,
  description text not null,
  notes text,
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.catalog_units is 'Katalog jednostek treningowych. Publiczny odczyt opublikowanych; zapis tylko admin.';

create table public.shoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  brand text not null,
  model text not null,
  nickname text,
  role public.shoe_role not null default 'daily',
  status public.shoe_status not null default 'active',
  initial_distance_m numeric(9, 1) not null default 0 check (initial_distance_m >= 0),
  limit_distance_m numeric(9, 1) not null default 650000 check (limit_distance_m > 0),
  purchased_on date,
  retired_on date,
  notes text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index shoes_user_created on public.shoes (user_id, created_at desc, id desc);

create table public.races (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  race_date date not null,
  distance_m numeric(9, 1) not null check (distance_m > 0),
  priority public.race_priority not null default 'B',
  status public.race_status not null default 'planned',
  location text,
  url text,
  goal_time_s integer check (goal_time_s > 0),
  predicted_time_s integer check (predicted_time_s > 0),
  pacing_plan jsonb,
  notes text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index races_user_date on public.races (user_id, race_date desc, id desc);

create table public.plan_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  position smallint not null default 0,
  catalog_unit_id uuid references public.catalog_units (id) on delete set null,
  race_id uuid,
  title text,
  description text,
  planned_distance_m numeric(9, 1) check (planned_distance_m >= 0),
  planned_duration_s integer check (planned_duration_s >= 0),
  intensity text,
  hr_limit smallint check (hr_limit between 60 and 240),
  phase public.training_phase,
  status public.plan_day_status not null default 'planned',
  athlete_note text,
  coach_note text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (race_id, user_id) references public.races (id, user_id) on delete set null (race_id)
);
create index plan_days_user_day on public.plan_days (user_id, day, position, id);

-- Trener nie zmienia notatki biegacza, biegacz nie zmienia notatki trenera.
create function private.guard_plan_day_notes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_client_role() then
    new.updated_by := auth.uid();
    if tg_op = 'INSERT' then
      new.created_by := auth.uid();
    end if;
    if auth.uid() = new.user_id then
      if new.coach_note is distinct from (case when tg_op = 'UPDATE' then old.coach_note end) then
        raise exception 'athlete cannot edit coach_note' using errcode = '42501';
      end if;
    elsif new.athlete_note is distinct from (case when tg_op = 'UPDATE' then old.athlete_note end) then
      raise exception 'coach cannot edit athlete_note' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger plan_days_guard_notes before insert or update on public.plan_days
  for each row execute function private.guard_plan_day_notes();

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- STRAVA: wiersze z source = 'strava' widzi WYŁĄCZNIE właściciel (nigdy trener, inni użytkownicy, widoki publiczne,
  -- agenci ani AI) i żyją najwyżej 7 dni (source_expires_at). Zapisuje je tylko serwer (integracja).
  source public.data_source not null,
  external_id text,
  sport public.activity_sport not null default 'run',
  title text,
  started_at timestamptz not null,
  -- Dzień aktywności liczony lokalnie przez @wydolni/core (nigdy toISOString().slice(0, 10)).
  local_date date not null,
  duration_s integer check (duration_s >= 0),
  elapsed_s integer check (elapsed_s >= 0),
  distance_m numeric(9, 1) check (distance_m >= 0),
  elevation_gain_m numeric(7, 1) check (elevation_gain_m >= 0),
  elevation_loss_m numeric(7, 1) check (elevation_loss_m >= 0),
  avg_hr smallint check (avg_hr between 20 and 250),
  max_hr smallint check (max_hr between 20 and 250),
  avg_power smallint check (avg_power >= 0),
  avg_cadence smallint check (avg_cadence >= 0),
  training_load numeric(7, 1),
  rpe smallint check (rpe between 1 and 10),
  notes text,
  catalog_unit_id uuid references public.catalog_units (id) on delete set null,
  plan_day_id uuid,
  shoe_id uuid,
  source_synced_at timestamptz,
  source_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (plan_day_id, user_id) references public.plan_days (id, user_id) on delete set null (plan_day_id),
  foreign key (shoe_id, user_id) references public.shoes (id, user_id) on delete set null (shoe_id),
  constraint activities_strava_cache_7_days check (
    source <> 'strava'
    or (source_synced_at is not null and source_expires_at is not null
        and source_expires_at <= source_synced_at + interval '7 days')
  )
);
comment on table public.activities is
  'Aktywności. source = strava: tylko właściciel (Strava API Policy 2.3, 5.3), cache ≤ 7 dni, zero AI.';
comment on column public.activities.source is
  'fit/gpx/manual/garmin/strava/health. Wiersze strava nigdy dla innych użytkowników (także trenera) ani AI.';

create unique index activities_external on public.activities (user_id, source, external_id)
  where external_id is not null;
create index activities_user_started on public.activities (user_id, started_at desc, id desc);
create index activities_user_local_date on public.activities (user_id, local_date);
create index activities_shoe on public.activities (shoe_id) where shoe_id is not null;
create index activities_strava_expiry on public.activities (source_expires_at) where source = 'strava';

create table public.activity_streams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  activity_id uuid not null,
  format public.stream_format not null,
  -- Plik leży w prywatnym buckecie activity-files pod ścieżką {user_id}/{activity_id}/{plik}.
  storage_bucket text not null default 'activity-files' check (storage_bucket = 'activity-files'),
  storage_path text not null unique,
  size_bytes bigint check (size_bytes >= 0),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  sample_count integer check (sample_count >= 0),
  has_gps boolean not null default false,
  has_hr boolean not null default false,
  has_power boolean not null default false,
  laps jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete cascade,
  check (storage_path like user_id::text || '/' || activity_id::text || '/%')
);
comment on table public.activity_streams is
  'Metadane plików aktywności (FIT/GPX w Storage) i okrążenia. Dostęp jak do aktywności (Strava tylko właściciel).';
create index activity_streams_activity on public.activity_streams (activity_id, created_at, id);

create table public.race_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  race_id uuid not null unique,
  activity_id uuid,
  official_time_s integer not null check (official_time_s > 0),
  place_overall integer check (place_overall > 0),
  place_category integer check (place_category > 0),
  category text,
  -- Splity pochodzące z aktywności Stravy nie mogą trafić tutaj (kopia danych Stravy poza cache) — pilnuje aplikacja.
  splits jsonb,
  lessons text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (race_id, user_id) references public.races (id, user_id) on delete cascade,
  foreign key (activity_id, user_id) references public.activities (id, user_id) on delete set null (activity_id)
);
create index race_results_user_created on public.race_results (user_id, created_at desc, id desc);

create table public.athlete_zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Historia wersji: każda zmiana = nowy wiersz; obowiązuje najnowszy valid_from ≤ dziś (tie-breaker created_at, id).
  valid_from date not null,
  source public.zone_source not null,
  race_result_id uuid,
  hr_max smallint check (hr_max between 100 and 240),
  hr_rest smallint check (hr_rest between 25 and 120),
  lthr smallint check (lthr between 80 and 230),
  lt1_hr smallint check (lt1_hr between 60 and 230),
  lt2_hr smallint check (lt2_hr between 60 and 230),
  lt1_pace_s_per_km numeric(6, 2) check (lt1_pace_s_per_km > 0),
  lt2_pace_s_per_km numeric(6, 2) check (lt2_pace_s_per_km > 0),
  threshold_power smallint check (threshold_power > 0),
  -- Wyliczone przez @wydolni/core (model wybiera, kod liczy).
  hr_zones jsonb,
  pace_zones jsonb,
  note text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (race_result_id, user_id) references public.race_results (id, user_id) on delete set null (race_result_id)
);
create index athlete_zones_user_valid on public.athlete_zones (user_id, valid_from desc, created_at desc, id desc);

-- ============================================================================
-- 5. Zdrowie i żywienie (art. 9 RODO — nigdy publicznie)
-- ============================================================================

create table public.wellness_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  -- Strava nie dostarcza danych regeneracji; zakaz wprost, żeby nie mieszać źródeł.
  source public.data_source not null default 'manual' check (source <> 'strava'),
  weight_kg numeric(5, 2) check (weight_kg between 25 and 300),
  sleep_minutes smallint check (sleep_minutes between 0 and 1440),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  resting_hr smallint check (resting_hr between 20 and 150),
  hrv_ms numeric(6, 1) check (hrv_ms > 0),
  readiness smallint check (readiness between 1 and 10),
  steps integer check (steps >= 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);
comment on table public.wellness_days is
  'Regeneracja: waga, sen, RHR, HRV. Dane zdrowotne — nigdy publicznie; trener tylko z uprawnieniem wellness_read.';

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  -- null = produkt współdzielony (Open Food Facts / kuratorski) bez danych osobowych; inaczej prywatny produkt użytkownika.
  owner_id uuid references public.profiles (id) on delete cascade,
  source public.food_source not null,
  name text not null,
  brand text,
  barcode text,
  off_code text,
  kcal_per_100g numeric(6, 1) not null check (kcal_per_100g >= 0),
  protein_g_per_100g numeric(5, 1) check (protein_g_per_100g >= 0),
  carbs_g_per_100g numeric(5, 1) check (carbs_g_per_100g >= 0),
  sugar_g_per_100g numeric(5, 1) check (sugar_g_per_100g >= 0),
  fat_g_per_100g numeric(5, 1) check (fat_g_per_100g >= 0),
  fiber_g_per_100g numeric(5, 1) check (fiber_g_per_100g >= 0),
  salt_g_per_100g numeric(5, 2) check (salt_g_per_100g >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((owner_id is null) = (source <> 'user'))
);
comment on table public.foods is
  'Produkty (wartości na 100 g). owner_id null = współdzielone (OFF z atrybucją ODbL), zapis tylko admin.';
create index foods_owner_created on public.foods (owner_id, created_at desc, id desc);
create index foods_barcode on public.foods (barcode) where barcode is not null;

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  servings numeric(4, 1) not null default 1 check (servings > 0),
  -- [{ "food_id": uuid, "grams": number }]; wartości liczy @wydolni/core.
  ingredients jsonb not null default '[]',
  instructions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index recipes_user_created on public.recipes (user_id, created_at desc, id desc);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  meal_type public.meal_type not null,
  eaten_at timestamptz,
  food_id uuid references public.foods (id) on delete set null,
  recipe_id uuid,
  name text not null,
  grams numeric(7, 1) check (grams > 0),
  servings numeric(4, 1) check (servings > 0),
  -- Migawka wartości z chwili wpisu (liczy @wydolni/core).
  kcal numeric(7, 1) check (kcal >= 0),
  protein_g numeric(6, 1) check (protein_g >= 0),
  carbs_g numeric(6, 1) check (carbs_g >= 0),
  fat_g numeric(6, 1) check (fat_g >= 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete set null (recipe_id)
);
comment on table public.meals is 'Posiłki dnia. Dane zdrowotne (art. 9) — tylko właściciel, nigdy publicznie ani dla trenera.';
create index meals_user_day on public.meals (user_id, day, created_at, id);

-- ============================================================================
-- 6. Treści: agenci, newsy, blog
-- ============================================================================

create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  agent public.agent_kind not null,
  model text,
  status public.agent_run_status not null default 'running',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  cost_pln numeric(10, 4) not null default 0 check (cost_pln >= 0),
  error_message text,
  output jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.agent_runs is
  'Przebiegi agentów z kosztem. Tylko admin. Agenci nigdy nie dostają danych użytkowników ani Stravy.';
create index agent_runs_created on public.agent_runs (created_at desc, id desc);

create table public.news_items (
  id uuid primary key default gen_random_uuid(),
  url text not null unique check (url ~ '^https?://'),
  source_name text not null,
  title text not null,
  -- Fakty własnymi słowami, bez kopiowania tekstu źródła (prawo_i_licencje.md § 2 i § 8).
  facts text not null,
  event_date date,
  topic text,
  status public.news_status not null default 'new',
  agent_run_id uuid references public.agent_runs (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index news_items_created on public.news_items (created_at desc, id desc);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  excerpt text,
  body_md text not null,
  cover_image_path text,
  tags text[] not null default '{}',
  status public.post_status not null default 'draft',
  ai_assisted boolean not null default false,
  ai_disclosure text,
  quality_checks jsonb,
  agent_run_id uuid references public.agent_runs (id) on delete set null,
  author_id uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Publikacja tylko po akceptacji człowieka (AI Act art. 50 ust. 4; panel admina).
  constraint posts_published_reviewed check (
    status <> 'published' or (published_at is not null and reviewed_by is not null and reviewed_at is not null)
  ),
  constraint posts_ai_disclosure check (not ai_assisted or ai_disclosure is not null)
);
comment on table public.posts is 'Wpisy bloga. Publiczny odczyt opublikowanych; zapis tylko admin.';
create index posts_published on public.posts (published_at desc, id desc) where status = 'published';

create table public.post_sources (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  news_item_id uuid references public.news_items (id) on delete set null,
  url text not null check (url ~ '^https?://'),
  source_name text not null,
  title text,
  accessed_on date,
  position smallint not null default 0,
  created_at timestamptz not null default now()
);
create index post_sources_post on public.post_sources (post_id, position, id);

-- ============================================================================
-- 7. Społeczność i moderacja (Apple 1.2, DSA)
-- ============================================================================

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Komentarz jest pod wpisem bloga (publiczny) ALBO pod aktywnością (prywatny wątek biegacz ↔ trener).
  post_id uuid references public.posts (id) on delete cascade,
  activity_id uuid references public.activities (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  status public.comment_status not null default 'visible',
  moderation_note text,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(post_id, activity_id) = 1)
);
create index comments_post on public.comments (post_id, created_at, id) where post_id is not null;
create index comments_activity on public.comments (activity_id, created_at, id) where activity_id is not null;
create index comments_author on public.comments (author_id, created_at desc, id desc);

create function private.guard_comment_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_client_role() and not private.is_admin() then
    if (new.status, new.moderation_note) is distinct from (old.status, old.moderation_note) then
      raise exception 'only moderators change comment status' using errcode = '42501';
    end if;
    if new.body is distinct from old.body then
      new.edited_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger comments_guard before update on public.comments
  for each row execute function private.guard_comment_update();
create trigger comments_immutable before update on public.comments
  for each row execute function private.forbid_column_changes('id', 'author_id', 'post_id', 'activity_id', 'parent_id', 'created_at');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references public.profiles (id) on delete set null,
  target_type public.report_target not null,
  -- Bez FK: zgłoszenie (historia moderacji, DSA) przeżywa usunięcie treści.
  target_id uuid not null,
  reason public.report_reason not null,
  details text check (char_length(details) <= 4000),
  status public.report_status not null default 'open',
  -- Uzasadnienie decyzji (DSA art. 17).
  resolution_note text,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reports_status_created on public.reports (status, created_at, id);
create index reports_reporter on public.reports (reporter_id, created_at desc, id desc);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

-- ============================================================================
-- 8. Dowody: zgody i zdarzenia prawne (append-only, bez kaskad)
-- ============================================================================

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  -- SET NULL zamiast CASCADE: po usunięciu konta dowód zostaje z pseudonimem (lekcja 36).
  user_id uuid references auth.users (id) on delete set null,
  user_pseudonym text,
  purpose public.consent_purpose not null,
  granted boolean not null,
  document_version text not null,
  -- SHA-256 pokazanej treści zgody.
  text_hash text not null check (text_hash ~ '^[0-9a-f]{64}$'),
  channel public.consent_channel not null,
  created_at timestamptz not null default now()
);
comment on table public.consents is
  'Zgody (art. 9 RODO osobno dla zdrowia i żywienia). Każda zmiana = nowy wiersz; append-only; zapis przez record_consent().';
create index consents_user_purpose on public.consents (user_id, purpose, created_at desc, id desc);

create table public.legal_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  user_pseudonym text,
  event_type public.legal_event_type not null,
  document public.legal_document,
  document_version text,
  document_hash text check (document_hash ~ '^[0-9a-f]{64}$'),
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  check (event_type <> 'document_accepted' or (document is not null and document_version is not null and document_hash is not null))
);
comment on table public.legal_events is
  'Akceptacje dokumentów z hashem i zdarzenia RODO. Append-only; zapis przez record_document_acceptance() lub serwer.';
create index legal_events_user on public.legal_events (user_id, created_at desc, id desc);

-- UPDATE tylko pseudonimizacja (user_id → null, user_pseudonym ustawiany raz); DELETE tylko przez runner retencji
-- (SET LOCAL wydolni.evidence_retention = 'on'). Dotyczy wszystkich ról, także service_role i postgres.
create function private.enforce_evidence_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if coalesce(current_setting('wydolni.evidence_retention', true), '') = 'on' then
      return old;
    end if;
    raise exception '% is append-only', tg_table_name using errcode = '42501';
  end if;
  if tg_op = 'TRUNCATE' then
    raise exception '% is append-only', tg_table_name using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'user_id' - 'user_pseudonym') = (to_jsonb(old) - 'user_id' - 'user_pseudonym')
     and (new.user_id is not distinct from old.user_id or new.user_id is null)
     and (new.user_pseudonym is not distinct from old.user_pseudonym or old.user_pseudonym is null) then
    return new;
  end if;
  raise exception '% is append-only (only pseudonymisation allowed)', tg_table_name using errcode = '42501';
end;
$$;

create trigger consents_append_only before update or delete on public.consents
  for each row execute function private.enforce_evidence_append_only();
create trigger consents_no_truncate before truncate on public.consents
  for each statement execute function private.enforce_evidence_append_only();
create trigger legal_events_append_only before update or delete on public.legal_events
  for each row execute function private.enforce_evidence_append_only();
create trigger legal_events_no_truncate before truncate on public.legal_events
  for each statement execute function private.enforce_evidence_append_only();

-- ============================================================================
-- 9. Triggery wspólne: id/created_at od serwera, updated_at, niezmienny właściciel
-- ============================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'coach_links', 'catalog_units', 'shoes', 'races', 'plan_days', 'activities', 'activity_streams',
    'race_results', 'athlete_zones', 'wellness_days', 'foods', 'recipes', 'meals', 'agent_runs', 'news_items',
    'posts', 'post_sources', 'comments', 'reports', 'blocks', 'consents', 'legal_events'
  ] loop
    execute format(
      'create trigger %I before insert on public.%I for each row execute function private.enforce_server_defaults()',
      t || '_server_defaults', t);
  end loop;

  foreach t in array array[
    'catalog_units', 'shoes', 'races', 'plan_days', 'activities', 'activity_streams', 'race_results',
    'athlete_zones', 'wellness_days', 'foods', 'recipes', 'meals', 'agent_runs', 'news_items', 'posts',
    'comments', 'reports'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_updated_at', t);
  end loop;

  foreach t in array array[
    'shoes', 'races', 'plan_days', 'race_results', 'athlete_zones', 'wellness_days', 'recipes', 'meals',
    'activity_streams'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.forbid_column_changes(''id'', ''user_id'', ''created_at'')',
      t || '_immutable', t);
  end loop;
end;
$$;

-- Źródło aktywności jest niezmienne — nie da się „przepisać” wiersza Stravy na inne źródło.
create trigger activities_immutable before update on public.activities
  for each row execute function private.forbid_column_changes('id', 'user_id', 'source', 'external_id', 'created_at');
create trigger foods_immutable before update on public.foods
  for each row execute function private.forbid_column_changes('id', 'owner_id', 'created_at');
create trigger blocks_immutable before update on public.blocks
  for each row execute function private.forbid_column_changes('id', 'blocker_id', 'blocked_id', 'created_at');

-- ============================================================================
-- 10. RLS — polityki
-- ============================================================================
-- Konwencja: (select auth.uid()) i (select private.…()) — wyliczane raz na zapytanie (initPlan).
-- Brak polityki = brak dostępu (fail-closed). service_role omija RLS (tylko serwer i agenci).

alter table public.profiles enable row level security;
alter table public.coach_links enable row level security;
alter table public.catalog_units enable row level security;
alter table public.shoes enable row level security;
alter table public.races enable row level security;
alter table public.plan_days enable row level security;
alter table public.activities enable row level security;
alter table public.activity_streams enable row level security;
alter table public.race_results enable row level security;
alter table public.athlete_zones enable row level security;
alter table public.wellness_days enable row level security;
alter table public.foods enable row level security;
alter table public.recipes enable row level security;
alter table public.meals enable row level security;
alter table public.agent_runs enable row level security;
alter table public.news_items enable row level security;
alter table public.posts enable row level security;
alter table public.post_sources enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.consents enable row level security;
alter table public.legal_events enable row level security;

-- profiles: właściciel; połączony trener/biegacz widzi profil drugiej strony. Publicznie tylko widok public_profiles.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_linked_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- coach_links: obie strony widzą; tworzenie i przyjęcie tylko przez RPC; zmiany pilnuje trigger guard.
create policy coach_links_select on public.coach_links for select to authenticated
  using (athlete_id = (select auth.uid()) or coach_id = (select auth.uid()));
create policy coach_links_update on public.coach_links for update to authenticated
  using (athlete_id = (select auth.uid()) or coach_id = (select auth.uid()))
  with check (athlete_id = (select auth.uid()) or coach_id = (select auth.uid()));

-- catalog_units: publiczny odczyt opublikowanych; admin wszystko.
create policy catalog_units_select on public.catalog_units for select to anon, authenticated
  using (is_published or (select private.is_admin()));
create policy catalog_units_admin_insert on public.catalog_units for insert to authenticated
  with check ((select private.is_admin()));
create policy catalog_units_admin_update on public.catalog_units for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy catalog_units_admin_delete on public.catalog_units for delete to authenticated
  using ((select private.is_admin()));

-- Tabele właściciela (bez dostępu trenera): shoes, recipes, meals.
create policy shoes_owner_select on public.shoes for select to authenticated
  using (user_id = (select auth.uid()));
create policy shoes_owner_insert on public.shoes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()));
create policy shoes_owner_update on public.shoes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy shoes_owner_delete on public.shoes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy recipes_owner_select on public.recipes for select to authenticated
  using (user_id = (select auth.uid()));
create policy recipes_owner_insert on public.recipes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()));
create policy recipes_owner_update on public.recipes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy recipes_owner_delete on public.recipes for delete to authenticated
  using (user_id = (select auth.uid()));

-- meals: dane zdrowotne; tylko właściciel; food_id musi być widoczny dla właściciela (własny albo współdzielony).
create policy meals_owner_select on public.meals for select to authenticated
  using (user_id = (select auth.uid()));
create policy meals_owner_insert on public.meals for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (select private.age_verified())
    and (food_id is null or exists (select 1 from public.foods f where f.id = food_id))
  );
create policy meals_owner_update on public.meals for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (food_id is null or exists (select 1 from public.foods f where f.id = food_id))
  );
create policy meals_owner_delete on public.meals for delete to authenticated
  using (user_id = (select auth.uid()));

-- foods: współdzielone (owner_id null) czyta każdy zalogowany, zapis admin; prywatne tylko właściciel.
create policy foods_select on public.foods for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy foods_insert on public.foods for insert to authenticated
  with check (
    (owner_id = (select auth.uid()) and (select private.age_verified()))
    or (owner_id is null and (select private.is_admin()))
  );
create policy foods_update on public.foods for update to authenticated
  using (owner_id = (select auth.uid()) or (owner_id is null and (select private.is_admin())))
  with check (owner_id = (select auth.uid()) or (owner_id is null and (select private.is_admin())));
create policy foods_delete on public.foods for delete to authenticated
  using (owner_id = (select auth.uid()) or (owner_id is null and (select private.is_admin())));

-- races / race_results: właściciel; trener z races_read tylko odczyt. Publicznie przez widoki public_*.
create policy races_select on public.races for select to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'races_read'));
create policy races_owner_insert on public.races for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()));
create policy races_owner_update on public.races for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy races_owner_delete on public.races for delete to authenticated
  using (user_id = (select auth.uid()));

create policy race_results_select on public.race_results for select to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'races_read'));
create policy race_results_owner_insert on public.race_results for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()));
create policy race_results_owner_update on public.race_results for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy race_results_owner_delete on public.race_results for delete to authenticated
  using (user_id = (select auth.uid()));

-- plan_days: właściciel; trener plan_read (odczyt) / plan_write (zapis; notatki pilnuje trigger).
create policy plan_days_select on public.plan_days for select to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'plan_read'));
create policy plan_days_insert on public.plan_days for insert to authenticated
  with check (
    (user_id = (select auth.uid()) and (select private.age_verified()))
    or (private.coach_can(user_id, 'plan_write') and (select private.age_verified()))
  );
create policy plan_days_update on public.plan_days for update to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'plan_write'))
  with check (user_id = (select auth.uid()) or private.coach_can(user_id, 'plan_write'));
create policy plan_days_delete on public.plan_days for delete to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'plan_write'));

-- activities.
-- STRAVA: trener widzi aktywność tylko gdy source <> 'strava'. Wiersze Stravy są wyłącznie dla właściciela —
-- nigdy dla innych użytkowników (także trenera), widoków publicznych ani AI (Strava API Policy 2.3, 5.3).
-- Klient nie może sam zapisać wiersza Stravy (robi to integracja po stronie serwera, z limitem cache 7 dni).
create policy activities_select on public.activities for select to authenticated
  using (
    user_id = (select auth.uid())
    or (source <> 'strava' and private.coach_can(user_id, 'activities'))
  );
create policy activities_owner_insert on public.activities for insert to authenticated
  with check (user_id = (select auth.uid()) and source <> 'strava' and (select private.age_verified()));
-- Wiersze Stravy to kopia tylko do odczytu (klient nie przedłuży cache ani nie zmieni danych); usunąć wolno.
create policy activities_owner_update on public.activities for update to authenticated
  using (user_id = (select auth.uid()) and source <> 'strava')
  with check (user_id = (select auth.uid()) and source <> 'strava');
create policy activities_owner_delete on public.activities for delete to authenticated
  using (user_id = (select auth.uid()));

-- activity_streams: jak aktywności. STRAVA: strumienie aktywności Stravy nigdy dla trenera ani innych.
create policy activity_streams_select on public.activity_streams for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.activities a
      where a.id = activity_streams.activity_id
        and a.source <> 'strava'
        and private.coach_can(a.user_id, 'activities')
    )
  );
create policy activity_streams_owner_insert on public.activity_streams for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (select private.age_verified())
    and exists (
      select 1 from public.activities a
      where a.id = activity_streams.activity_id and a.user_id = (select auth.uid()) and a.source <> 'strava'
    )
  );
create policy activity_streams_owner_update on public.activity_streams for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy activity_streams_owner_delete on public.activity_streams for delete to authenticated
  using (user_id = (select auth.uid()));

-- athlete_zones: właściciel; trener zones_read (odczyt) i zones_write (tylko nowa wersja).
create policy athlete_zones_select on public.athlete_zones for select to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'zones_read'));
create policy athlete_zones_insert on public.athlete_zones for insert to authenticated
  with check (
    created_by = (select auth.uid()) and (select private.age_verified())
    and (user_id = (select auth.uid()) or private.coach_can(user_id, 'zones_write'))
  );
create policy athlete_zones_owner_update on public.athlete_zones for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy athlete_zones_owner_delete on public.athlete_zones for delete to authenticated
  using (user_id = (select auth.uid()));

-- wellness_days: dane zdrowotne — NIGDY publicznie; trener tylko z jawnym wellness_read; Strava wykluczona.
create policy wellness_days_select on public.wellness_days for select to authenticated
  using (
    user_id = (select auth.uid())
    or (source <> 'strava' and private.coach_can(user_id, 'wellness_read'))
  );
create policy wellness_days_owner_insert on public.wellness_days for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()));
create policy wellness_days_owner_update on public.wellness_days for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy wellness_days_owner_delete on public.wellness_days for delete to authenticated
  using (user_id = (select auth.uid()));

-- agent_runs, news_items: tylko admin (agenci piszą kluczem serwerowym).
create policy agent_runs_admin on public.agent_runs for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy news_items_admin on public.news_items for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- posts / post_sources: publiczny odczyt opublikowanych; zapis tylko admin.
create policy posts_select on public.posts for select to anon, authenticated
  using ((status = 'published' and published_at <= now()) or (select private.is_admin()));
create policy posts_admin_insert on public.posts for insert to authenticated
  with check ((select private.is_admin()));
create policy posts_admin_update on public.posts for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy posts_admin_delete on public.posts for delete to authenticated
  using ((select private.is_admin()));

create policy post_sources_select on public.post_sources for select to anon, authenticated
  using (exists (select 1 from public.posts p where p.id = post_sources.post_id));
create policy post_sources_admin_insert on public.post_sources for insert to authenticated
  with check ((select private.is_admin()));
create policy post_sources_admin_update on public.post_sources for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy post_sources_admin_delete on public.post_sources for delete to authenticated
  using ((select private.is_admin()));

-- comments: tabela bazowa — autor, admin i uczestnicy wątku aktywności (właściciel + trener z dostępem;
-- aktywność Stravy jest dla trenera niewidoczna, więc i jej wątek). Publiczne komentarze bloga: widok public_post_comments.
create policy comments_select on public.comments for select to authenticated
  using (
    author_id = (select auth.uid())
    or (select private.is_admin())
    or (activity_id is not null and exists (select 1 from public.activities a where a.id = comments.activity_id))
  );
create policy comments_insert on public.comments for insert to authenticated
  with check (
    author_id = (select auth.uid()) and status = 'visible' and (select private.age_verified())
    and (
      (post_id is not null and exists (
        select 1 from public.posts p where p.id = comments.post_id and p.status = 'published'))
      or (activity_id is not null and exists (select 1 from public.activities a where a.id = comments.activity_id))
    )
  );
create policy comments_update on public.comments for update to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()))
  with check (author_id = (select auth.uid()) or (select private.is_admin()));
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()));

-- reports: zgłasza zalogowany; widzi swoje; obsługuje admin.
create policy reports_select on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open' and resolved_by is null);
create policy reports_admin_update on public.reports for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- blocks: tylko blokujący widzi i zarządza (zablokowany nie dowiaduje się o blokadzie).
create policy blocks_owner_select on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy blocks_owner_insert on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy blocks_owner_delete on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- consents / legal_events: właściciel tylko czyta; zapis przez funkcje RPC (security definer) lub serwer.
create policy consents_owner_select on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy legal_events_owner_select on public.legal_events for select to authenticated
  using (user_id = (select auth.uid()));

-- ============================================================================
-- 11. Uprawnienia ról (obrona w głąb obok RLS)
-- ============================================================================
-- Supabase domyślnie daje anon/authenticated ALL na nowych tabelach. Anon dostaje tylko to, co publiczne;
-- TRUNCATE/REFERENCES/TRIGGER nie są potrzebne żadnemu klientowi (TRUNCATE omija RLS).

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t);
    if t in ('catalog_units', 'posts', 'post_sources') then
      execute format('revoke insert, update, delete on public.%I from anon', t);
    else
      execute format('revoke all on public.%I from anon', t);
    end if;
  end loop;
end;
$$;

-- Dowody: klient nigdy nie zapisuje bezpośrednio (tylko przez funkcje).
revoke insert, update, delete on public.consents, public.legal_events from authenticated;

-- Funkcje używane w politykach RLS i widokach muszą być wykonywalne przez role klienta.
grant execute on function
  private.is_client_role(), private.is_admin(), private.try_uuid(text), private.warsaw_year(),
  private.age_verified(), private.coach_can(uuid, public.coach_permission), private.is_linked_with(uuid)
to anon, authenticated, service_role;

-- ============================================================================
-- 12. Funkcje RPC (public = wystawione przez API; każda sprawdza auth.uid())
-- ============================================================================

create function public.create_coach_invite(
  p_email text,
  p_permissions public.coach_permission[] default '{activities,plan_read,plan_write,zones_read,races_read}'
)
returns table (link_id uuid, token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(p_email));
  v_token text;
  v_id uuid;
begin
  if v_uid is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if v_email = lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'cannot invite yourself' using errcode = '22023';
  end if;
  if (select count(*) from public.coach_links cl
      where cl.athlete_id = v_uid and cl.status = 'pending' and cl.expires_at > now()) >= 10 then
    raise exception 'too many pending invites' using errcode = '54000';
  end if;

  -- 2 × uuid v4 = 244 bity losowości (pg_strong_random); w bazie tylko skrót.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.coach_links (athlete_id, invited_email, invite_token_hash, permissions, expires_at)
  values (v_uid, v_email, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
          coalesce(p_permissions, '{}'), now() + interval '7 days')
  returning id into v_id;

  return query select v_id, v_token;
end;
$$;

comment on function public.create_coach_invite is
  'Biegacz zaprasza trenera (e-mail). Zwraca token jednorazowy (7 dni); w bazie tylko jego SHA-256.';

create function public.accept_coach_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_link public.coach_links;
begin
  if v_uid is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_link from public.coach_links cl
  where cl.invite_token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
    and cl.status = 'pending'
    and cl.expires_at > now()
  for update;

  -- Jeden komunikat dla „nie ma / wygasło / inny adres” (bez wyroczni).
  if v_link.id is null
     or v_link.invited_email <> lower(coalesce(auth.jwt() ->> 'email', ''))
     or v_link.athlete_id = v_uid
     or exists (select 1 from public.coach_links cl
                where cl.athlete_id = v_link.athlete_id and cl.coach_id = v_uid and cl.status = 'active') then
    raise exception 'invalid or expired invite' using errcode = '22023';
  end if;

  update public.coach_links
  set coach_id = v_uid, status = 'active', accepted_at = now(), invite_token_hash = null
  where id = v_link.id;

  return v_link.id;
end;
$$;

comment on function public.accept_coach_invite is
  'Trener przyjmuje zaproszenie tokenem; adres e-mail z JWT musi zgadzać się z zaproszeniem.';

create function public.record_consent(
  p_purpose public.consent_purpose,
  p_granted boolean,
  p_document_version text,
  p_text_hash text,
  p_channel public.consent_channel
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.consents (user_id, purpose, granted, document_version, text_hash, channel)
  values (auth.uid(), p_purpose, p_granted, p_document_version, lower(p_text_hash), p_channel)
  returning id into v_id;
  return v_id;
end;
$$;

comment on function public.record_consent is
  'Zapis wyrażenia albo wycofania zgody (nowy wiersz). Aktualny stan = najnowszy wiersz dla celu.';

create function public.record_document_acceptance(
  p_document public.legal_document,
  p_document_version text,
  p_document_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.legal_events (user_id, event_type, document, document_version, document_hash)
  values (auth.uid(), 'document_accepted', p_document, p_document_version, lower(p_document_hash))
  returning id into v_id;
  return v_id;
end;
$$;

comment on function public.record_document_acceptance is 'Akceptacja dokumentu (regulamin, polityka, zasady społeczności) z hashem treści.';

revoke all on function public.create_coach_invite(text, public.coach_permission[]) from public, anon;
revoke all on function public.accept_coach_invite(text) from public, anon;
revoke all on function public.record_consent(public.consent_purpose, boolean, text, text, public.consent_channel) from public, anon;
revoke all on function public.record_document_acceptance(public.legal_document, text, text) from public, anon;
grant execute on function public.create_coach_invite(text, public.coach_permission[]) to authenticated;
grant execute on function public.accept_coach_invite(text) to authenticated;
grant execute on function public.record_consent(public.consent_purpose, boolean, text, text, public.consent_channel) to authenticated;
grant execute on function public.record_document_acceptance(public.legal_document, text, text) to authenticated;

-- Sprzątanie cache Stravy (≤ 7 dni). Harmonogram (pg_cron albo cron serwera) — do ustawienia przy integracji;
-- pliki w Storage usuwa serwer przez Storage API.
create function private.purge_expired_strava_cache()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.activities a where a.source = 'strava' and a.source_expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.purge_expired_strava_cache() from public, anon, authenticated;

-- ============================================================================
-- 13. Storage: prywatny bucket na pliki FIT/GPX
-- ============================================================================
-- Ścieżka: {user_id}/{activity_id}/{nazwa}. Bez publicznego CDN (dane zdrowotne).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'activity-files', 'activity-files', false, 52428800,
  array['application/octet-stream', 'application/vnd.ant.fit', 'application/fit', 'application/gpx+xml',
        'application/vnd.garmin.tcx+xml', 'application/xml', 'text/xml', 'application/json', 'application/gzip']
);

-- Odczyt: właściciel folderu albo trener z uprawnieniem activities — tylko gdy plik należy do aktywności,
-- którą trener widzi, i która NIE pochodzi ze Stravy (pliki Stravy wyłącznie dla właściciela).
create policy activity_files_select on storage.objects for select to authenticated
  using (
    bucket_id = 'activity-files'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.activities a
        where a.id = private.try_uuid((storage.foldername(name))[2])
          and a.user_id = private.try_uuid((storage.foldername(name))[1])
          and a.source <> 'strava'
          and private.coach_can(a.user_id, 'activities')
      )
    )
  );
create policy activity_files_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'activity-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.age_verified())
  );
create policy activity_files_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'activity-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'activity-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy activity_files_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'activity-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============================================================================
-- 14. Widoki publiczne (wąskie kolumny; tylko rekordy jawnie oznaczone)
-- ============================================================================
-- Widoki działają z prawami właściciela (security_invoker = false), żeby anon nie potrzebował dostępu do tabel
-- bazowych. Dlatego każdy widok sam filtruje: profil publiczny + rekord oznaczony. Nigdy dane zdrowotne ani Strava.
-- Uprawnienia: tylko SELECT (proste widoki są aktualizowalne — zapis przez widok ominąłby RLS).

create view public.public_profiles with (security_barrier = true) as
select
  p.id,
  p.username,
  p.display_name,
  case when 'bio' = any (p.public_fields) then p.bio end as bio,
  case when 'avatar' = any (p.public_fields) then p.avatar_path end as avatar_path,
  case when 'level' = any (p.public_fields) then p.level end as level
from public.profiles p
where p.is_public;

create view public.public_races with (security_barrier = true) as
select r.id, r.user_id, r.name, r.race_date, r.distance_m, r.status, r.location
from public.races r
join public.profiles p on p.id = r.user_id
where r.is_public and p.is_public;

create view public.public_race_results with (security_barrier = true) as
select
  rr.id, rr.user_id, rr.race_id, r.name as race_name, r.race_date, r.distance_m,
  rr.official_time_s, rr.place_overall, rr.place_category, rr.category
from public.race_results rr
join public.races r on r.id = rr.race_id
join public.profiles p on p.id = rr.user_id
where rr.is_public and p.is_public;

-- Przebieg buta publicznie liczony BEZ aktywności ze Stravy (agregat danych Stravy nie może wyjść poza właściciela).
create view public.public_shoes with (security_barrier = true) as
select
  s.id, s.user_id, s.brand, s.model, s.role, s.status,
  s.initial_distance_m + coalesce((
    select sum(a.distance_m) from public.activities a
    where a.shoe_id = s.id and a.user_id = s.user_id and a.source <> 'strava'
  ), 0) as distance_m
from public.shoes s
join public.profiles p on p.id = s.user_id
where s.is_public and p.is_public;

-- Komentarze bloga: tylko widoczne, pod opublikowanymi wpisami; bez komentarzy osób zablokowanych przez czytającego.
create view public.public_post_comments with (security_barrier = true) as
select c.id, c.post_id, c.parent_id, c.author_id, p.display_name as author_display_name, c.body, c.edited_at, c.created_at
from public.comments c
join public.posts po on po.id = c.post_id
join public.profiles p on p.id = c.author_id
where c.status = 'visible'
  and po.status = 'published'
  and po.published_at <= now()
  and not exists (
    select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = c.author_id
  );

do $$
declare
  v text;
begin
  foreach v in array array['public_profiles', 'public_races', 'public_race_results', 'public_shoes', 'public_post_comments'] loop
    execute format('revoke all on public.%I from public, anon, authenticated', v);
    execute format('grant select on public.%I to anon, authenticated', v);
  end loop;
end;
$$;
