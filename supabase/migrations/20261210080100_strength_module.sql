-- Moduł treningu siłowego, część 2/2 (plan docs/plans/strength-training.md §3, issue #2006).
-- Migracja tylko dodająca: pięć tabel (program → sesje → ćwiczenia → zapis ćwiczenia → zapis serii)
-- i kolumna profiles.modules (wybór modułów aplikacji).
-- Dane to dane treningowe (ciężar, powtórzenia, RIR), ale notatki mogą wspominać ból albo kontuzję, więc traktujemy je
-- jak plan_days.athlete_note: nigdy publicznie, trener widzi je tylko przez przyjęte zaproszenie z uprawnieniem.
-- Wymaga 20261210080000 (wartości strength_read / strength_write).
-- Rollback: supabase/rollback/20261210080100_strength_module.down.sql.
--
-- Każda tabela ma athlete_id (sportowiec = właściciel danych) i klucze złożone (rodzic, athlete_id), więc dziecko
-- nie może wskazać rodzica innego sportowca, a polityki RLS nie potrzebują złączeń.

-- ============================================================================
-- 1. Wybór modułów aplikacji (null = jeszcze nie wybrano; klient wylicza domyślne z user_type)
-- ============================================================================

alter table public.profiles
  add column modules text[]
  check (modules <@ array['running', 'nutrition', 'strength', 'coach']::text[]);
comment on column public.profiles.modules is
  'Włączone moduły: running, nutrition, strength, coach. Null = nie wybrano (domyślne z user_type). Wyłączenie tylko chowa moduł.';

-- ============================================================================
-- 2. Tabele
-- ============================================================================

create table public.strength_programs (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- kto ułożył program: sportowiec (samodzielnie) albo trener; ustawia trigger, klient go nie zmieni.
  -- Usunięcie konta autora (np. trenera) nie kasuje programu sportowca ani jego wykonania — autor znika (null).
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  starts_on date,
  weeks smallint not null default 4 check (weeks between 1 and 52),
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, athlete_id)
);
comment on table public.strength_programs is
  'Program treningu siłowego sportowca (tygodnie → sesje A/B → ćwiczenia). Układa sportowiec lub trener ze strength_write.';
create index strength_programs_athlete on public.strength_programs (athlete_id, created_at desc, id desc);

create table public.strength_sessions (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  program_id uuid not null,
  week smallint not null check (week between 1 and 52),
  label text not null default 'A' check (char_length(label) between 1 and 40),
  position smallint not null default 0 check (position >= 0),
  planned_on date,
  plan_day_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, athlete_id),
  foreign key (program_id, athlete_id) references public.strength_programs (id, athlete_id) on delete cascade,
  foreign key (plan_day_id, athlete_id) references public.plan_days (id, user_id) on delete set null (plan_day_id)
);
comment on table public.strength_sessions is 'Trening (np. tydzień 2, sesja A) w programie. plan_day_id łączy go z kalendarzem.';
create index strength_sessions_program on public.strength_sessions (program_id, week, position, id);
create index strength_sessions_athlete_day on public.strength_sessions (athlete_id, planned_on);

create table public.strength_prescriptions (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  session_id uuid not null,
  position smallint not null default 0 check (position >= 0),
  exercise text not null check (char_length(exercise) between 1 and 120),
  catalog_key text check (char_length(catalog_key) <= 80),
  -- Zapis trenera jak w arkuszu (8+8, 20m+20m, rir2, 2011, (30s)150s, 2x8kg). Surowy tekst zostaje bez poprawek;
  -- parsowanie i liczenie robi @wydolni/core.
  reps_text text not null default '' check (char_length(reps_text) <= 40),
  sets smallint check (sets between 1 and 30),
  rir text not null default '' check (char_length(rir) <= 20),
  tempo text not null default '' check (char_length(tempo) <= 20),
  rest_text text not null default '' check (char_length(rest_text) <= 40),
  load_text text not null default '' check (char_length(load_text) <= 40),
  coach_comment text not null default '' check (char_length(coach_comment) <= 1000),
  video_url text not null default '' check (video_url = '' or (char_length(video_url) <= 500 and video_url ~ '^https://')),
  optional boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, athlete_id),
  foreign key (session_id, athlete_id) references public.strength_sessions (id, athlete_id) on delete cascade
);
comment on table public.strength_prescriptions is 'Ćwiczenie w sesji: zapis trenera (powtórzenia, serie, RIR, tempo ruchu, przerwa, ciężar).';
create index strength_prescriptions_session on public.strength_prescriptions (session_id, position, id);

create table public.strength_exercise_logs (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  prescription_id uuid not null,
  status text not null default 'done' check (status in ('done', 'partial', 'skipped', 'substituted')),
  substitute text not null default '' check (char_length(substitute) <= 120),
  athlete_note text not null default '' check (char_length(athlete_note) <= 2000),
  coach_reply text not null default '' check (char_length(coach_reply) <= 2000),
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, athlete_id),
  -- jeden zapis na ćwiczenie planu
  unique (prescription_id),
  foreign key (prescription_id, athlete_id) references public.strength_prescriptions (id, athlete_id) on delete cascade
);
comment on table public.strength_exercise_logs is
  'Wykonanie ćwiczenia przez sportowca. Notatka może zawierać dane o zdrowiu — tylko sportowiec i trener ze strength_read/write. '
  'coach_reply zapisuje wyłącznie trener, resztę wyłącznie sportowiec (trigger).';
create index strength_exercise_logs_athlete on public.strength_exercise_logs (athlete_id, logged_at desc, id desc);

create table public.strength_set_logs (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  exercise_log_id uuid not null,
  set_no smallint not null check (set_no between 1 and 60),
  side text check (side in ('left', 'right')),
  reps_done smallint check (reps_done between 0 and 1000),
  distance_m numeric(8, 1) check (distance_m between 0 and 100000),
  load_kg numeric(7, 2) check (load_kg between 0 and 1000),
  rir smallint check (rir between 0 and 10),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, athlete_id),
  foreign key (exercise_log_id, athlete_id) references public.strength_exercise_logs (id, athlete_id) on delete cascade
);
comment on table public.strength_set_logs is 'Jedna seria (a przy ćwiczeniu jednostronnym jedna strona serii) odhaczona przez sportowca.';
create unique index strength_set_logs_one_per_set on public.strength_set_logs (exercise_log_id, set_no, coalesce(side, ''));

-- ============================================================================
-- 3. Triggery: id/created_at od serwera, updated_at, pola niezmienne, autor, odpowiedź trenera
-- ============================================================================

do $$
declare
  t text;
begin
  foreach t in array array['strength_programs', 'strength_sessions', 'strength_prescriptions',
                           'strength_exercise_logs', 'strength_set_logs'] loop
    execute format(
      'create trigger %I before insert on public.%I for each row execute function private.enforce_server_defaults()',
      t || '_server_defaults', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_updated_at', t);
  end loop;
end;
$$;

create trigger strength_programs_immutable before update on public.strength_programs
  for each row execute function private.forbid_column_changes('id', 'athlete_id', 'created_at');
create trigger strength_sessions_immutable before update on public.strength_sessions
  for each row execute function private.forbid_column_changes('id', 'athlete_id', 'program_id', 'created_at');
create trigger strength_prescriptions_immutable before update on public.strength_prescriptions
  for each row execute function private.forbid_column_changes('id', 'athlete_id', 'created_at');
create trigger strength_exercise_logs_immutable before update on public.strength_exercise_logs
  for each row execute function private.forbid_column_changes('id', 'athlete_id', 'prescription_id', 'created_at');
create trigger strength_set_logs_immutable before update on public.strength_set_logs
  for each row execute function private.forbid_column_changes('id', 'athlete_id', 'exercise_log_id', 'created_at');

-- Autora programu ustawia serwer (klient nie podszyje się pod trenera) i klient go potem nie zmienia.
-- Nie przez forbid_column_changes: ON DELETE SET NULL po usunięciu konta autora musi móc wyczyścić to pole.
create function private.guard_strength_program_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_client_role() then
    if tg_op = 'INSERT' then
      new.author_id := auth.uid();
    elsif new.author_id is distinct from old.author_id then
      raise exception 'column strength_programs.author_id is immutable' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger strength_programs_guard_author before insert or update on public.strength_programs
  for each row execute function private.guard_strength_program_author();

-- Sportowiec nie zmienia odpowiedzi trenera; trener zmienia wyłącznie coach_reply (nie zapis sportowca).
create function private.guard_strength_coach_reply()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_client_role() then
    return new;
  end if;
  if auth.uid() = new.athlete_id then
    if new.coach_reply is distinct from (case when tg_op = 'UPDATE' then old.coach_reply else '' end) then
      raise exception 'athlete cannot edit coach_reply' using errcode = '42501';
    end if;
  elsif tg_op = 'INSERT'
     or (to_jsonb(new) - 'coach_reply' - 'updated_at') is distinct from (to_jsonb(old) - 'coach_reply' - 'updated_at') then
    raise exception 'coach can edit only coach_reply' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger strength_exercise_logs_guard_reply before insert or update on public.strength_exercise_logs
  for each row execute function private.guard_strength_coach_reply();

-- Czy pod programem / sesją / ćwiczeniem są już zapisy sportowca. Trener nie usunie planu z wykonaniem
-- (kaskada skasowałaby dane sportowca); sportowiec może zawsze. security definer: bez zależności od RLS wywołującego.
create function private.strength_has_logs(p_scope text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.strength_exercise_logs l
    join public.strength_prescriptions p on p.id = l.prescription_id
    join public.strength_sessions s on s.id = p.session_id
    where case p_scope
            when 'program' then s.program_id = p_id
            when 'session' then s.id = p_id
            when 'prescription' then p.id = p_id
            else false
          end
  );
$$;
revoke all on function private.strength_has_logs(text, uuid) from public, anon;
grant execute on function private.strength_has_logs(text, uuid) to authenticated;

-- ============================================================================
-- 4. RLS
-- ============================================================================
-- Sportowiec: wszystko swoje (zapis wymaga potwierdzonego wieku 16+).
-- Trener z aktywnym zaproszeniem:
--   strength_write → odczyt i zapis programów, sesji i ćwiczeń sportowca oraz odczyt jego zapisów;
--   strength_read  → odczyt programu i zapisów, a zapis tylko coach_reply (trigger);
-- bez zaproszenia, z oczekującym albo odwołanym — nic.

alter table public.strength_programs enable row level security;
alter table public.strength_sessions enable row level security;
alter table public.strength_prescriptions enable row level security;
alter table public.strength_exercise_logs enable row level security;
alter table public.strength_set_logs enable row level security;

do $$
declare
  t text;
begin
  -- Plan (programy, sesje, ćwiczenia): czyta właściciel i trener ze strength_read lub strength_write; zapisuje
  -- właściciel i trener ze strength_write; trener nie usuwa tego, co ma już zapisy sportowca.
  foreach t in array array['strength_programs', 'strength_sessions', 'strength_prescriptions'] loop
    execute format($f$
      create policy %1$I on public.%2$I for select to authenticated
      using (athlete_id = (select auth.uid())
             or private.coach_can(athlete_id, 'strength_read') or private.coach_can(athlete_id, 'strength_write'))
    $f$, t || '_select', t);
    execute format($f$
      create policy %1$I on public.%2$I for insert to authenticated
      with check (
        (select private.age_verified())
        and (athlete_id = (select auth.uid()) or private.coach_can(athlete_id, 'strength_write')))
    $f$, t || '_insert', t);
    execute format($f$
      create policy %1$I on public.%2$I for update to authenticated
      using (athlete_id = (select auth.uid()) or private.coach_can(athlete_id, 'strength_write'))
      with check (athlete_id = (select auth.uid()) or private.coach_can(athlete_id, 'strength_write'))
    $f$, t || '_update', t);
  end loop;

  create policy strength_programs_delete on public.strength_programs for delete to authenticated
    using (athlete_id = (select auth.uid())
           or (private.coach_can(athlete_id, 'strength_write') and not private.strength_has_logs('program', id)));
  create policy strength_sessions_delete on public.strength_sessions for delete to authenticated
    using (athlete_id = (select auth.uid())
           or (private.coach_can(athlete_id, 'strength_write') and not private.strength_has_logs('session', id)));
  create policy strength_prescriptions_delete on public.strength_prescriptions for delete to authenticated
    using (athlete_id = (select auth.uid())
           or (private.coach_can(athlete_id, 'strength_write') and not private.strength_has_logs('prescription', id)));

  -- Zapisy sportowca: czyta właściciel i trener (strength_read / strength_write); zapisuje właściciel.
  foreach t in array array['strength_exercise_logs', 'strength_set_logs'] loop
    execute format($f$
      create policy %1$I on public.%2$I for select to authenticated
      using (athlete_id = (select auth.uid())
             or private.coach_can(athlete_id, 'strength_read') or private.coach_can(athlete_id, 'strength_write'))
    $f$, t || '_select', t);
    execute format($f$
      create policy %1$I on public.%2$I for insert to authenticated
      with check (athlete_id = (select auth.uid()) and (select private.age_verified()))
    $f$, t || '_insert', t);
    execute format($f$
      create policy %1$I on public.%2$I for delete to authenticated
      using (athlete_id = (select auth.uid()))
    $f$, t || '_delete', t);
  end loop;

  create policy strength_set_logs_update on public.strength_set_logs for update to authenticated
    using (athlete_id = (select auth.uid())) with check (athlete_id = (select auth.uid()));
  -- Zapis ćwiczenia: sportowiec (cały), trener ze strength_read/write (tylko coach_reply — pilnuje trigger).
  create policy strength_exercise_logs_update on public.strength_exercise_logs for update to authenticated
    using (athlete_id = (select auth.uid())
           or private.coach_can(athlete_id, 'strength_read') or private.coach_can(athlete_id, 'strength_write'))
    with check (athlete_id = (select auth.uid())
           or private.coach_can(athlete_id, 'strength_read') or private.coach_can(athlete_id, 'strength_write'));

  -- Uprawnienia ról jak w migracji początkowej: anon nic, klient bez TRUNCATE/REFERENCES/TRIGGER.
  foreach t in array array['strength_programs', 'strength_sessions', 'strength_prescriptions',
                           'strength_exercise_logs', 'strength_set_logs'] loop
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
  end loop;
end;
$$;
