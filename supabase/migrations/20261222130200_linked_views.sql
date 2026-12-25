-- Widoki dla trenera: stała lista kolumn tego, co pokazują ekrany trenera. Tabele czyta właściciel.
-- Wdrażać dopiero, gdy działająca aplikacja czyta te widoki. Migracja nie zmienia żadnego wiersza.
-- Rollback: supabase/rollback/20261222130200_linked_views.down.sql.

-- 1. Regeneracja (wellness_read), bez wierszy ze Stravy.
create view public.linked_wellness_days with (security_barrier = true) as
select w.id, w.user_id, w.day, w.source, w.weight_kg, w.sleep_minutes, w.resting_hr, w.hrv_ms, w.steps, w.created_at, w.updated_at
from public.wellness_days w
where w.source <> 'strava' and private.coach_can(w.user_id, 'wellness_read');
comment on view public.linked_wellness_days is
  'Regeneracja sportowca dla trenera z wellness_read: waga, sen, tętno spoczynkowe, HRV, kroki. Bez Stravy. Tylko odczyt.';

-- 2. Starty i wyniki (races_read).
create view public.linked_races with (security_barrier = true) as
select r.id, r.user_id, r.name, r.race_date, r.distance_m, r.priority, r.status, r.goal_time_s, r.created_at, r.updated_at
from public.races r
where private.coach_can(r.user_id, 'races_read');
comment on view public.linked_races is
  'Kalendarz startów sportowca dla trenera z races_read. Tylko odczyt.';
create view public.linked_race_results with (security_barrier = true) as
select w.id, w.user_id, w.race_id, w.official_time_s, w.created_at, w.updated_at
from public.race_results w
where private.coach_can(w.user_id, 'races_read');
comment on view public.linked_race_results is
  'Czasy ze startów sportowca dla trenera z races_read. Tylko odczyt.';

-- 3. Posiłki (nutrition_read).
create view public.linked_meals with (security_barrier = true) as
select m.id, m.user_id, m.day, m.meal_type, m.eaten_at, m.food_id, m.recipe_id, m.name, m.grams, m.servings, m.amount_unit,
  m.kcal, m.protein_g, m.carbs_g, m.fat_g, m.sugar_g, m.fiber_g, m.sodium_mg, m.created_at, m.updated_at
from public.meals m
where private.coach_can(m.user_id, 'nutrition_read');
comment on view public.linked_meals is
  'Posiłki sportowca dla trenera z nutrition_read. Tylko odczyt.';

revoke all on public.linked_wellness_days, public.linked_races, public.linked_race_results, public.linked_meals
  from public, anon, authenticated;
grant select on public.linked_wellness_days, public.linked_races, public.linked_race_results, public.linked_meals to authenticated;

-- 4. Tabele: odczyt tylko właściciela. Meals i nutrition_settings mają osobną politykę właściciela (…_owner_select).
drop policy wellness_days_select on public.wellness_days;
create policy wellness_days_select on public.wellness_days for select to authenticated
  using (user_id = (select auth.uid()));
drop policy races_select on public.races;
create policy races_select on public.races for select to authenticated
  using (user_id = (select auth.uid()));
drop policy race_results_select on public.race_results;
create policy race_results_select on public.race_results for select to authenticated
  using (user_id = (select auth.uid()));
drop policy meals_coach_select on public.meals;
drop policy nutrition_settings_coach_select on public.nutrition_settings;

comment on table public.meals is
  'Posiłki dnia. Dane zdrowotne (art. 9) — właściciel; trener tylko widok linked_meals (nutrition_read); nigdy publicznie.';
comment on table public.nutrition_settings is
  'Dane do wyliczeń żywienia (płeć, rok, wzrost, waga zapasowa, deficyt). Art. 9 — tylko właściciel.';
