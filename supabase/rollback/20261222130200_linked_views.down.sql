-- Rollback 20261222130200_linked_views: polityki jak w 20261102120000 i 20261221090100.
create policy nutrition_settings_coach_select on public.nutrition_settings for select to authenticated
  using (private.coach_can(user_id, 'nutrition_read'));
create policy meals_coach_select on public.meals for select to authenticated
  using (private.coach_can(user_id, 'nutrition_read'));
drop policy race_results_select on public.race_results;
create policy race_results_select on public.race_results for select to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'races_read'));
drop policy races_select on public.races;
create policy races_select on public.races for select to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'races_read'));
drop policy wellness_days_select on public.wellness_days;
create policy wellness_days_select on public.wellness_days for select to authenticated
  using (user_id = (select auth.uid()) or (source <> 'strava' and private.coach_can(user_id, 'wellness_read')));
drop view public.linked_meals, public.linked_race_results, public.linked_races, public.linked_wellness_days;
comment on table public.meals is
  'Posiłki dnia. Dane zdrowotne (art. 9) — właściciel; trener tylko odczyt z nutrition_read (zgoda sportowca); nigdy publicznie.';
comment on table public.nutrition_settings is
  'Dane do wyliczeń żywienia (płeć, rok, wzrost, waga zapasowa, deficyt). Art. 9 — właściciel; trener tylko odczyt z nutrition_read.';
