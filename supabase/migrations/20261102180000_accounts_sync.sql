-- Wydolni — konta i synchronizacja (strumień F2-1, 2026-11-02).
--
-- Po zalogowaniu te same repozytoria @wydolni/data czytają i zapisują Supabase (adapter `packages/data/src/supabase.ts`),
-- więc baza musi pomieścić wszystko, co tryb lokalny już zapisuje:
-- 1. profiles: typ użytkownika (biegacz / lifestyle / oba) i cel startowy z onboardingu.
-- 2. nutrition_settings, nutrition_days: kolekcje żywienia, które dotąd były tylko w urządzeniu (dane z art. 9).
-- 3. activity_streams: zredukowany strumień (próbki ~1/5 s) w wierszu — plik źródłowy FIT/GPX nadal nie jest zapisywany.
-- 4. catalog_units: 70 jednostek z @wydolni/core z id = catalogUnitId(kod), bo plan zapisuje te id już lokalnie.
-- 5. delete_my_account(): usunięcie konta z aplikacji (RODO art. 17, Apple 5.1.1(v)).
--
-- Migracja tylko dodająca. Rollback: supabase/rollback/20261102180000_accounts_sync.down.sql.

-- ============================================================================
-- 1. Profil: typ użytkownika i cel startowy
-- ============================================================================

create type public.user_type as enum ('runner', 'lifestyle', 'both');
create type public.start_goal as enum (
  'race',             -- przygotować się do startu
  'run_regularly',    -- biegać regularnie
  'start_running',    -- zacząć biegać
  'lose_weight',
  'gain_weight',
  'maintain_weight',
  'get_fit'           -- poprawić formę
);

alter table public.profiles
  add column user_type public.user_type,
  add column start_goal public.start_goal;

comment on column public.profiles.user_type is
  'Onboarding: biegacz / lifestyle / oba — ustawia ekran „Dziś”. Null = onboarding niedokończony.';
comment on column public.profiles.start_goal is 'Cel wybrany przy onboardingu (opcjonalny); szczegóły celów w module „Cele”.';

-- ============================================================================
-- 2. Żywienie: ustawienia do wyliczeń i ustawienia dnia (dane zdrowotne — tylko właściciel)
-- ============================================================================

create type public.biological_sex as enum ('male', 'female');
create type public.nutrition_day_kind as enum ('rest', 'easy', 'quality', 'long', 'race');

create table public.nutrition_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Płeć tylko do wzoru BMR (Mifflin–St Jeor); nie trafia do profilu ani widoków publicznych.
  sex public.biological_sex not null,
  birth_year smallint not null check (birth_year >= 1900),
  height_cm smallint not null check (height_cm between 100 and 250),
  weight_kg numeric(5, 2) check (weight_kg between 25 and 300),
  -- Zakładany deficyt dzienny w kcal (0 = utrzymanie, ujemny = nadwyżka); granice liczy @wydolni/core.
  deficit_per_day smallint not null default 0 check (deficit_per_day between -2000 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);
comment on table public.nutrition_settings is
  'Dane do wyliczeń żywienia (płeć, rok, wzrost, waga zapasowa, deficyt). Art. 9 — tylko właściciel, nigdy trener ani publicznie.';

create table public.nutrition_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  -- Ręczny typ dnia i km biegu, gdy nie wynikają z planu ani dziennika.
  kind public.nutrition_day_kind,
  run_km numeric(5, 1) check (run_km between 0 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);
comment on table public.nutrition_days is 'Ustawienia dnia żywienia (typ dnia, km). Art. 9 — tylko właściciel.';

do $$
declare
  t text;
begin
  foreach t in array array['nutrition_settings', 'nutrition_days'] loop
    execute format(
      'create trigger %I before insert on public.%I for each row execute function private.enforce_server_defaults()',
      t || '_server_defaults', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_updated_at', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.forbid_column_changes(''id'', ''user_id'', ''created_at'')',
      t || '_immutable', t);

    execute format('alter table public.%I enable row level security', t);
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

    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
  end loop;
end;
$$;

-- ============================================================================
-- 3. Strumień aktywności w wierszu (bez pliku w Storage)
-- ============================================================================
-- Tryb lokalny trzyma wynik parsowania FIT/GPX (zredukowany strumień), nie plik. Po zalogowaniu ten sam kształt
-- trafia tutaj; storage_path zostaje unikalnym kluczem {user_id}/{activity_id}/stream.json bez obiektu w buckecie.

alter table public.activity_streams
  add column source_format public.stream_format,
  add column samples jsonb,
  add column step_s numeric(6, 2) check (step_s > 0),
  -- Start i meta trasy (okolice domu) — pod przyszłe strefy prywatności; nigdy w widokach publicznych.
  add column route_endpoints jsonb,
  add column privacy_zone_pending boolean not null default false;

comment on column public.activity_streams.samples is
  'Zredukowany strumień (~1 próbka / step_s s) z @wydolni/core prepareImport. Dostęp jak do aktywności (Strava tylko właściciel).';

-- ============================================================================
-- 4. Katalog jednostek z @wydolni/core
-- ============================================================================
-- Id = catalogUnitId(kod) z packages/data/src/plan.ts — plan w trybie lokalnym już zapisuje te id w
-- plan_days.catalog_unit_id. Tempa nie są tu zapisane (liczy je core z profilu). Zgodność z core pilnuje
-- test packages/data/src/supabase-catalog.test.ts. Zmiana katalogu w core = nowa migracja z upsertem.

insert into public.catalog_units
  (id, code, name, category, intensity, phases, levels, description, notes, sort_order, is_published)
select v.id::uuid, v.code, v.name, v.category, v.intensity, v.phases, v.levels, v.description, v.notes, v.sort_order, true
from (values
  ('c47a1000-0000-4000-8000-000000004531', 'E1', 'Easy 8–10 km', 'E', 'E', '{base,build,peak,taper,recovery}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Spokojny bieg w dolnej części strefy easy; dobry dzień po akcencie.', null, 1),
  ('c47a1000-0000-4000-8000-000000004532', 'E2', 'Easy 12 km', 'E', 'E', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Spokojny bieg w strefie easy.', null, 2),
  ('c47a1000-0000-4000-8000-000000004533', 'E3', 'Easy 14–16 km', 'E', 'E', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Dłuższy spokojny bieg w fazie bazy.', null, 3),
  ('c47a1000-0000-4000-8000-000000004534', 'E4', 'Trucht regeneracyjny 6–8 km', 'E', 'E (wolny koniec)', '{recovery,taper}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Bardzo spokojny trucht, wolniej niż zwykły easy.', null, 4),
  ('c47a1000-0000-4000-8000-000000004535', 'E5', 'Easy + 6×100 m rytmy', 'E', 'E + R', '{base,build,peak,taper,recovery}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Bieg easy zakończony rytmami 100 m swobodnie szybko.', null, 5),
  ('c47a1000-0000-4000-8000-000000004536', 'E6', 'Easy + 8×20"/40"', 'E', 'E + R', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Bieg easy z ośmioma przyspieszeniami 20 s co minutę.', null, 6),
  ('c47a1000-0000-4000-8000-000000004537', 'E7', 'Easy w terenie', 'E', 'E wg tętna', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Easy w lesie lub terenie; prowadzi tętno, nie tempo.', null, 7),
  ('c47a1000-0000-4000-8000-000000004538', 'E8', 'Easy progresywny 12 km', 'E', 'E → Z2', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Narastająco od easy do drugiego zakresu. Końcówka to już akcent — nie planuj dzień przed akcentem.', null, 8),
  ('c47a1000-0000-4000-8000-000000004539', 'E9', 'Easy na czczo 8–10 km', 'E', 'E', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Krótki easy przed śniadaniem, w dolnej części strefy.', null, 9),
  ('c47a1000-0000-4000-8000-000000453130', 'E10', 'Double easy 2×6–8 km', 'E', 'E', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Dwa krótkie biegi easy jednego dnia.', null, 10),
  ('c47a1000-0000-4000-8000-000000005031', 'P1', '20–25 min ciągiem', 'P', 'Q', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Ciągły bieg progowy; punkt odniesienia formy.', null, 11),
  ('c47a1000-0000-4000-8000-000000005032', 'P2', '2×15 min', 'P', 'Q', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Dwa bloki progowe.', '3'' trucht', 12),
  ('c47a1000-0000-4000-8000-000000005033', 'P3', '8×1 km', 'P', 'Q', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Odcinki kilometrowe w tempie progowym.', '60–90" trucht', 13),
  ('c47a1000-0000-4000-8000-000000005034', 'P4', '5×2 km', 'P', 'Q', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Odcinki dwukilometrowe w tempie progowym.', '90" trucht', 14),
  ('c47a1000-0000-4000-8000-000000005035', 'P5', '6×1,5 km', 'P', 'Q', '{build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Most do tempa specyficznego.', '90" trucht', 15),
  ('c47a1000-0000-4000-8000-000000005036', 'P6', '4×2 km', 'P', 'Q', '{build,peak}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Odcinki dwukilometrowe w tempie progowym.', '90" trucht', 16),
  ('c47a1000-0000-4000-8000-000000005037', 'P7', '3×3 km', 'P', 'Q', '{build,peak}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Długie odcinki progowe.', '2–3'' trucht', 17),
  ('c47a1000-0000-4000-8000-000000005038', 'P8', 'Drugi zakres 10–14 km', 'P', 'Z2', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Ciągły bieg w drugim zakresie jako konkretnej strefie.', null, 18),
  ('c47a1000-0000-4000-8000-000000005039', 'P9', '6×(1 km próg / 1 km luz) ciągiem', 'P', 'Q / L', '{build,peak}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Najcięższa jednostka progowa; maks. 1× na 3 tygodnie.', null, 19),
  ('c47a1000-0000-4000-8000-000000503130', 'P10', 'Szybsze rozbieganie 60 min', 'P', 'Z2 (pod LT1)', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Rozbieganie w górnej części tlenowej, tuż pod pierwszym progiem.', null, 20),
  ('c47a1000-0000-4000-8000-000000005631', 'V1', '5×1000 m', 'V', 'I', '{build,peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Klasyczne odcinki kilometrowe w strefie VO₂max.', '2:30–3:00', 21),
  ('c47a1000-0000-4000-8000-000000005632', 'V2', '6×800 m', 'V', 'I', '{build,peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Odcinki 800 m w strefie VO₂max.', '2:00–2:30', 22),
  ('c47a1000-0000-4000-8000-000000005633', 'V3', '6×3''', 'V', 'I', '{build,peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Odcinki na czas w strefie VO₂max.', '2–3''', 23),
  ('c47a1000-0000-4000-8000-000000005634', 'V4', '4×5''', 'V', 'T5K', '{build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Dłuższe odcinki, wolniej — w tempie 5 km.', '3''', 24),
  ('c47a1000-0000-4000-8000-000000005635', 'V5', '4×1200 m', 'V', 'I', '{build,peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Odcinki 1200 m w strefie VO₂max.', '3''', 25),
  ('c47a1000-0000-4000-8000-000000005636', 'V6', '20×30"/30" (Billat)', 'V', 'I', '{base,build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Krótkie zmiany 30 s szybko / 30 s wolno.', null, 26),
  ('c47a1000-0000-4000-8000-000000005637', 'V7', '10×400 m', 'V', 'I', '{base,build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Krótkie odcinki w strefie VO₂max.', '200 m trucht', 27),
  ('c47a1000-0000-4000-8000-000000005638', 'V8', 'Piramida 1-2-3-4-3-2-1''', 'V', 'I', '{build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Piramida odcinków na czas.', 'przerwa = czas odcinka', 28),
  ('c47a1000-0000-4000-8000-000000005639', 'V9', 'Fartlek 1-2-3-2-1''', 'V', 'I', '{base,build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Fartlek na czas (Hudson).', null, 29),
  ('c47a1000-0000-4000-8000-000000563130', 'V10', '3×(4×400 m)', 'V', 'I', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Trzy bloki odcinków 400 m.', '60", 3'' między blokami', 30),
  ('c47a1000-0000-4000-8000-000000005331', 'S1', '10×1 km @T10K', 'S', 'T10K', '{peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Tydzień 1–3 bloku.', '90" w miejscu', 31),
  ('c47a1000-0000-4000-8000-000000005332', 'S2', '6×1,5 km @T10K', 'S', 'T10K', '{peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Tydzień 3–5 bloku.', '2'' w miejscu', 32),
  ('c47a1000-0000-4000-8000-000000005333', 'S3', '5×2 km @T10K', 'S', 'T10K', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Tydzień 5–7 bloku.', '3'' w miejscu', 33),
  ('c47a1000-0000-4000-8000-000000005334', 'S4', '3×3 km @T10K', 'S', 'T10K', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], '2–3 tygodnie przed startem.', '3'' w miejscu', 34),
  ('c47a1000-0000-4000-8000-000000005335', 'S5', '4×2 km @T10K', 'S', 'T10K', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Tydzień 4–6 bloku.', '90" w miejscu', 35),
  ('c47a1000-0000-4000-8000-000000005336', 'S6', '5×3 km @THM', 'S', 'THM', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Tydzień 1–3 bloku półmaratońskiego.', '2'' w miejscu', 36),
  ('c47a1000-0000-4000-8000-000000005337', 'S7', '4×4 km @THM', 'S', 'THM', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Tydzień 3–5 bloku półmaratońskiego.', '2'' w miejscu', 37),
  ('c47a1000-0000-4000-8000-000000005338', 'S8', '3×5 km @THM', 'S', 'THM', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Tydzień 5–7 bloku półmaratońskiego.', '3'' w miejscu', 38),
  ('c47a1000-0000-4000-8000-000000005339', 'S9', '2×6 km @THM', 'S', 'THM', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Tydzień 6–8 bloku półmaratońskiego.', '3'' w miejscu', 39),
  ('c47a1000-0000-4000-8000-000000533130', 'S10', '5×1 km @T5K', 'S', 'T5K', '{peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Tydzień 4–7 bloku pod 5 km.', '2–3''', 40),
  ('c47a1000-0000-4000-8000-000000004b31', 'K1', '6–8×100 m', 'K', 'swobodnie', '{base,build,peak,taper,recovery}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Swobodne przebieżki.', '100 m marsz', 41),
  ('c47a1000-0000-4000-8000-000000004b32', 'K2', '10×20"/40"', 'K', 'R', '{base,build,peak,taper,recovery}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Krótkie przyspieszenia.', null, 42),
  ('c47a1000-0000-4000-8000-000000004b33', 'K3', '10–12×200 m', 'K', 'R', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Odcinki 200 m w rytmie.', '200 m trucht', 43),
  ('c47a1000-0000-4000-8000-000000004b34', 'K4', '20×200 m', 'K', 'R', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Duża liczba odcinków 200 m w rytmie.', '200 m trucht', 44),
  ('c47a1000-0000-4000-8000-000000004b35', 'K5', '10–12×400 m', 'K', 'I–T5K', '{base,build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Odcinki 400 m (Raczyński, opcja 1).', '200 m trucht', 45),
  ('c47a1000-0000-4000-8000-000000004b36', 'K6', '20×400 m', 'K', 'T10K–I', '{build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Odcinki 400 m (opcja 2).', '200 m trucht', 46),
  ('c47a1000-0000-4000-8000-000000004b37', 'K7', '20×400 m', 'K', 'T10K', '{peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Odcinki 400 m z krótką przerwą (opcja 3).', '100 m trucht', 47),
  ('c47a1000-0000-4000-8000-000000004b38', 'K8', '2×(10×400 m)', 'K', 'blok 1 wolniej, blok 2 szybciej', '{build,peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Dwa bloki odcinków 400 m, drugi szybszy.', '200 m trucht, 1 km między blokami', 48),
  ('c47a1000-0000-4000-8000-000000004b39', 'K9', '12×1''', 'K', 'T5K–I', '{build,peak}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Minutowe odcinki.', '1'' trucht', 49),
  ('c47a1000-0000-4000-8000-0000004b3130', 'K10', '4×80–100 m przyspieszenia', 'K', 'dynamicznie', '{taper}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Pobudzenie dzień przed startem.', null, 50),
  ('c47a1000-0000-4000-8000-000000004431', 'D1', 'Wybieganie 16–18 km', 'D', 'L', '{base,build,peak,taper,recovery}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Spokojne wybieganie.', null, 51),
  ('c47a1000-0000-4000-8000-000000004432', 'D2', 'Wybieganie 20–24 km', 'D', 'L', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Długie wybieganie pod półmaraton.', null, 52),
  ('c47a1000-0000-4000-8000-000000004433', 'D3', 'Progresywny 18 km', 'D', 'L → Q', '{base,build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Ostatnie 5 km narastająco do progu.', null, 53),
  ('c47a1000-0000-4000-8000-000000004434', 'D4', '20 km, ostatnie 3 km @próg', 'D', 'L + Q', '{build}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Wybieganie z progową końcówką.', null, 54),
  ('c47a1000-0000-4000-8000-000000004435', 'D5', '22 km z 8 km @THM', 'D', 'L + THM', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Blok półmaratoński.', null, 55),
  ('c47a1000-0000-4000-8000-000000004436', 'D6', '26 km z 10 km @THM', 'D', 'L + THM', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Blok półmaratoński.', null, 56),
  ('c47a1000-0000-4000-8000-000000004437', 'D7', '22 km z 12 km @THM', 'D', 'L + THM', '{peak}'::public.training_phase[], '{C}'::public.athlete_level[], 'Kluczowa jednostka bloku półmaratońskiego.', null, 57),
  ('c47a1000-0000-4000-8000-000000004438', 'D8', 'Long zmienny 6×(1 km szybko / 1 km luz)', 'D', 'L + THM', '{build,peak}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Wybieganie ze zmianami tempa.', null, 58),
  ('c47a1000-0000-4000-8000-000000004439', 'D9', 'Długi w terenie 18–20 km', 'D', 'L wg tętna', '{base}'::public.training_phase[], '{B,C}'::public.athlete_level[], 'Wybieganie w terenie; prowadzi tętno.', null, 59),
  ('c47a1000-0000-4000-8000-000000443130', 'D10', 'Long na zmęczonych nogach', 'D', 'L', '{build}'::public.training_phase[], '{C}'::public.athlete_level[], 'Dzień po akcencie; maks. 1× na 4 tygodnie.', null, 60),
  ('c47a1000-0000-4000-8000-000000004731', 'G1', '8×200 m podbieg', 'G', 'na wysiłek', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Podbiegi 200 m.', 'zbieg truchtem', 61),
  ('c47a1000-0000-4000-8000-000000004732', 'G2', '10×200 m podbieg', 'G', 'na wysiłek', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Podbiegi 200 m.', 'zbieg truchtem', 62),
  ('c47a1000-0000-4000-8000-000000004733', 'G3', '2×(10×200 m) podbieg', 'G', 'na wysiłek', '{build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Dwa bloki podbiegów.', 'zbieg, 1 km między blokami', 63),
  ('c47a1000-0000-4000-8000-000000004734', 'G4', '10×150 m podbieg swobodnie', 'G', 'swobodnie', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Lekkie podbiegi, np. przed odcinkami w zakładce.', 'zbieg truchtem', 64),
  ('c47a1000-0000-4000-8000-000000004735', 'G5', '8×45" podbieg', 'G', 'na wysiłek', '{base,build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Podbiegi na czas (Almgren).', '90"', 65),
  ('c47a1000-0000-4000-8000-000000004736', 'G6', '6×300 m podbieg', 'G', 'na wysiłek', '{build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Dłuższe podbiegi.', 'zbieg + 1''', 66),
  ('c47a1000-0000-4000-8000-000000004737', 'G7', '12×100 m stromo', 'G', 'maksymalnie', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Krótkie, strome podbiegi siłowe (8–12%).', 'zbieg truchtem', 67),
  ('c47a1000-0000-4000-8000-000000004738', 'G8', 'Teren pofałdowany 10–12 km', 'G', 'E wg tętna', '{base}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Spokojny bieg po pagórkach.', null, 68),
  ('c47a1000-0000-4000-8000-000000004739', 'G9', '6×2'' podbieg', 'G', 'na wysiłek', '{build}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Długie podbiegi na czas.', 'zbieg truchtem', 69),
  ('c47a1000-0000-4000-8000-000000473130', 'G10', '6×300 m na bieżni', 'G', 'R', '{peak}'::public.training_phase[], '{A,B,C}'::public.athlete_level[], 'Zamiennik podbiegów w sezonie startowym.', '2''', 70)

) as v (id, code, name, category, intensity, phases, levels, description, notes, sort_order)
on conflict (code) do nothing;

-- ============================================================================
-- 5. Usunięcie konta z aplikacji
-- ============================================================================
-- Kasuje auth.users → kaskadą profil i wszystkie dane użytkownika. Dowody (consents, legal_events) zostają
-- z losowym pseudonimem i user_id = null (append-only pozwala tylko na pseudonimizację; lekcja 36).
-- Pliki w Storage: dziś aplikacja ich nie zapisuje (strumień w wierszu). Gdy dojdą, usuwa je serwer przez
-- Storage API przed wywołaniem tej funkcji (Supabase blokuje DELETE na storage.objects z SQL).

create function public.delete_my_account(p_confirm text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_pseudonym text := 'deleted:' || gen_random_uuid()::text;
begin
  if v_uid is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_confirm is distinct from 'USUŃ' then
    raise exception 'confirmation required' using errcode = '22023';
  end if;

  update public.consents set user_pseudonym = v_pseudonym where user_id = v_uid and user_pseudonym is null;
  update public.legal_events set user_pseudonym = v_pseudonym where user_id = v_uid and user_pseudonym is null;
  insert into public.legal_events (user_id, user_pseudonym, event_type) values (v_uid, v_pseudonym, 'account_deleted');

  -- FK on delete set null odpina dowody, kaskada usuwa profil i dane.
  delete from auth.users where id = v_uid;
end;
$$;

comment on function public.delete_my_account is
  'Usunięcie konta zalogowanego użytkownika (potwierdzenie „USUŃ”). Dane kaskadą; dowody zgód zostają z pseudonimem.';

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
