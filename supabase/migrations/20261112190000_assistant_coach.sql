-- Asystent AI i panel trenera — etap „tylko właściciel” (decyzje 2026-11-12: `docs/sesje/2026-11-12-asystent-trener.md`).
-- Migracja tylko dodająca. Karty podopiecznych zakłada trener i sam wpisuje do nich dane (podopieczny nie ma jeszcze
-- konta); to dane o zdrowiu osób trzecich: tylko właściciel wiersza, nigdy publicznie, bez widoków public_*.
-- Fail-closed: zapisywać nowe karty, rozmowy i zużycie AI może wyłącznie administrator (app_metadata.role = 'admin').
-- Otwarcie dla innych użytkowników = osobna migracja po decyzji właścicieli (zgoda `ai_features`, dokumenty prawne).
-- Rollback: supabase/rollback/20261112190000_assistant_coach.down.sql.

-- ============================================================================
-- 1. Karty podopiecznych
-- ============================================================================

create table public.coach_athletes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  birth_year smallint check (birth_year between 1920 and 2100),
  sex text check (sex in ('female', 'male')),
  weight_kg numeric(5, 1) check (weight_kg between 25 and 250),
  height_cm smallint check (height_cm between 120 and 230),
  hrmax smallint check (hrmax between 100 and 240),
  lthr smallint check (lthr between 80 and 230),
  goal text check (char_length(goal) <= 500),
  -- rekordy, historia treningu, kontuzje, dostępność — tekst trenera, trafia do kontekstu rozmowy z AI
  notes text check (char_length(notes) <= 8000),
  -- dzień, w którym podopieczny zgodził się na analizę swoich danych z użyciem AI; null = sesje AI zablokowane
  ai_consent_on date,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
comment on table public.coach_athletes is
  'Karty podopiecznych prowadzone przez trenera (dane wpisuje trener). Dane zdrowotne osób trzecich — tylko właściciel, nigdy publicznie.';
create index coach_athletes_user_created on public.coach_athletes (user_id, created_at, id);

-- ============================================================================
-- 2. Rozmowy z AI (athlete_id null = asystent do własnych danych) i ich wiadomości
-- ============================================================================

create table public.ai_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  athlete_id uuid,
  title text not null check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- user_id w kluczu: cudza karta kończy się błędem klucza obcego, nie zdradza istnienia wpisu.
  foreign key (athlete_id, user_id) references public.coach_athletes (id, user_id) on delete cascade
);
comment on table public.ai_sessions is
  'Rozmowy z asystentem AI: własne (athlete_id null) albo sesja analizy podopiecznego. Tylko właściciel.';
create index ai_sessions_user_created on public.ai_sessions (user_id, created_at desc, id desc);
create index ai_sessions_athlete on public.ai_sessions (athlete_id) where athlete_id is not null;

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  session_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 100000),
  -- liczba zrzutów ekranu wysłanych z wiadomością; samych obrazów nie przechowujemy
  attachments smallint not null default 0 check (attachments between 0 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.ai_sessions (id, user_id) on delete cascade
);
comment on table public.ai_messages is
  'Wiadomości rozmów z AI (tekst; obrazy nie są zapisywane). Mogą zawierać dane o zdrowiu — tylko właściciel.';
create index ai_messages_session_created on public.ai_messages (session_id, created_at, id);

-- ============================================================================
-- 3. Własne instrukcje asystenta (jeden wiersz na użytkownika)
-- ============================================================================

create table public.ai_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  instructions text check (char_length(instructions) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.ai_settings is 'Własne instrukcje użytkownika doklejane do instrukcji asystenta AI. Tylko właściciel.';

-- ============================================================================
-- 4. Zużycie AI — podstawa miesięcznego limitu kosztów (tokeny w bazie, koszt liczony przy odczycie)
-- ============================================================================

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- identyfikator żądania nadany przez klienta: to samo żądanie nie zostanie policzone ani wysłane dwa razy
  request_key uuid not null unique,
  status text not null default 'reserved' check (status in ('reserved', 'completed', 'failed')),
  model text check (char_length(model) <= 80),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.ai_usage is
  'Zużycie AI per żądanie: rezerwacja przed wywołaniem, tokeny po odpowiedzi. Bez treści rozmów. Wierszy nie da się usunąć ani poprawić po rozliczeniu.';
create index ai_usage_user_created on public.ai_usage (user_id, created_at desc, id desc);

-- ============================================================================
-- 5. Triggery wspólne (funkcje z migracji początkowej)
-- ============================================================================

do $$
declare
  t text;
begin
  foreach t in array array['coach_athletes', 'ai_sessions', 'ai_messages', 'ai_settings', 'ai_usage'] loop
    execute format(
      'create trigger %I before insert on public.%I for each row execute function private.enforce_server_defaults()',
      t || '_server_defaults', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_updated_at', t);
  end loop;
  foreach t in array array['coach_athletes', 'ai_settings'] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.forbid_column_changes(''id'', ''user_id'', ''created_at'')',
      t || '_immutable', t);
  end loop;
end;
$$;

create trigger ai_sessions_immutable before update on public.ai_sessions
  for each row execute function private.forbid_column_changes('id', 'user_id', 'athlete_id', 'created_at');
create trigger ai_messages_immutable before update on public.ai_messages
  for each row execute function private.forbid_column_changes('id', 'user_id', 'session_id', 'role', 'created_at');
create trigger ai_usage_immutable before update on public.ai_usage
  for each row execute function private.forbid_column_changes('id', 'user_id', 'request_key', 'created_at');

-- ============================================================================
-- 6. RLS — tylko właściciel; nowe wiersze tylko administrator (etap „tylko właściciel”)
-- ============================================================================

alter table public.coach_athletes enable row level security;
alter table public.ai_sessions enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_settings enable row level security;
alter table public.ai_usage enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['coach_athletes', 'ai_sessions', 'ai_messages', 'ai_settings'] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))',
      t || '_owner_select', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and (select private.age_verified()) and (select private.is_admin()))',
      t || '_admin_insert', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_owner_update', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))',
      t || '_owner_delete', t);
  end loop;
  foreach t in array array['coach_athletes', 'ai_sessions', 'ai_messages', 'ai_settings', 'ai_usage'] loop
    -- Uprawnienia ról jak w migracji początkowej (§ 11): anon nic, klient bez TRUNCATE/REFERENCES/TRIGGER.
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
  end loop;
end;
$$;

-- ai_usage: właściciel czyta swoje; rezerwuje tylko administrator; rozliczyć można wyłącznie własną rezerwację
-- (reserved → completed / failed). Brak polityki delete i brak powrotu do „reserved” = licznika nie da się wyzerować.
revoke delete on public.ai_usage from authenticated;
create policy ai_usage_owner_select on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));
create policy ai_usage_admin_insert on public.ai_usage for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'reserved' and (select private.is_admin()));
create policy ai_usage_settle on public.ai_usage for update to authenticated
  using (user_id = (select auth.uid()) and status = 'reserved')
  with check (user_id = (select auth.uid()) and status in ('completed', 'failed'));
