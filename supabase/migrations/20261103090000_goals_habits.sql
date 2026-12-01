-- F2-3: cele (waga, kroki, sen, km tygodniowo, czas na start), nawyki z serią dni, nastrój i energia dnia.
-- Migracja tylko dodająca. Dane celów i nawyków to dane o zdrowiu (art. 9 RODO): tylko właściciel, nigdy publicznie,
-- trener ich nie widzi (brak uprawnienia w coach_permission — dojdzie osobną decyzją). Limity bezpieczeństwa
-- (tempo ≤ 1% masy/tydz., BMI ≥ 18,5, brak redukcji < 18 lat) liczy @wydolni/core; baza pilnuje twardego tempa.
-- Rollback: supabase/rollback/20261103090000_goals_habits.down.sql.

-- ============================================================================
-- 1. Nastrój i energia dnia (skala 1–5) w wellness_days — te same polityki co reszta wpisu dnia
-- ============================================================================

alter table public.wellness_days
  add column mood smallint check (mood between 1 and 5),
  add column energy smallint check (energy between 1 and 5);

-- ============================================================================
-- 2. Cele
-- ============================================================================

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('weight', 'steps', 'sleep', 'weekly_km', 'race_time')),
  -- tylko cel wagowy: schudnąć / przytyć / utrzymać
  direction text check (direction in ('lose', 'gain', 'maintain')),
  -- waga startowa (kg) — od niej liczy się postęp celu wagowego
  start_value numeric(6, 2) check (start_value > 0),
  -- kg / kroki / godziny snu / km / sekundy (czas na start)
  target_value numeric(9, 2) not null check (target_value > 0),
  rate_pct_per_week numeric(4, 2) check (rate_pct_per_week between 0 and 1),
  start_date date not null default current_date,
  race_id uuid,
  status text not null default 'active' check (status in ('active', 'achieved', 'archived')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check ((kind = 'weight') = (direction is not null)),
  check (kind = 'race_time' or race_id is null),
  foreign key (race_id, user_id) references public.races (id, user_id) on delete set null (race_id)
);
comment on table public.goals is
  'Cele użytkownika (waga, kroki, sen, km/tydz., czas na start). Dane zdrowotne — tylko właściciel, nigdy publicznie.';
-- Jeden aktywny cel danego rodzaju.
create unique index goals_one_active on public.goals (user_id, kind) where status = 'active';
create index goals_user_created on public.goals (user_id, created_at desc, id desc);

-- ============================================================================
-- 3. Nawyki i ich odhaczenia
-- ============================================================================

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'custom' check (kind in ('steps', 'water', 'stretching', 'custom')),
  -- kroki na dzień albo litry wody; null = nawyk tak/nie
  target numeric(8, 1) check (target > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
comment on table public.habits is 'Nawyki z serią dni (np. 8000 kroków, woda 2 l). Tylko właściciel.';
create index habits_user_created on public.habits (user_id, created_at, id);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  habit_id uuid not null,
  day date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- user_id w kluczu: cudzy habit_id kończy się błędem klucza obcego, nie zdradza istnienia wpisu.
  unique (user_id, habit_id, day),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
comment on table public.habit_logs is 'Dni, w których nawyk został odhaczony ręcznie. Tylko właściciel.';
create index habit_logs_user_day on public.habit_logs (user_id, day);

-- ============================================================================
-- 4. Triggery wspólne (funkcje z migracji początkowej)
-- ============================================================================

do $$
declare
  t text;
begin
  foreach t in array array['goals', 'habits', 'habit_logs'] loop
    execute format(
      'create trigger %I before insert on public.%I for each row execute function private.enforce_server_defaults()',
      t || '_server_defaults', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_updated_at', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.forbid_column_changes(''id'', ''user_id'', ''created_at'')',
      t || '_immutable', t);
  end loop;
end;
$$;

-- ============================================================================
-- 5. RLS — tylko właściciel; zapis wymaga potwierdzonego wieku 16+
-- ============================================================================

alter table public.goals enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['goals', 'habits', 'habit_logs'] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))',
      t || '_owner_select', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and (select private.age_verified()))',
      t || '_owner_insert', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_owner_update', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))',
      t || '_owner_delete', t);
    -- Uprawnienia ról jak w migracji początkowej (§ 11): anon nic, klient bez TRUNCATE/REFERENCES/TRIGGER.
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
  end loop;
end;
$$;
