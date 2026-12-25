-- Widoki trenera (20261222130200): stałe kolumny, każdy z własnym uprawnieniem. Dane wymyślone.
begin;
select plan(39);
select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('w@test.pl');
select tests.create_user('r@test.pl');
select tests.create_user('d@test.pl');
select tests.create_user('p@test.pl');
select tests.create_user('n@test.pl');

select tests.authenticate_as('a@test.pl');
select set_config('tests.a', auth.uid()::text, true);
insert into public.wellness_days (day, resting_hr, note, mood, energy, sleep_quality, readiness) values ('2026-12-20', 44, 'x', 3, 3, 3, 3);
insert into public.races (name, race_date, distance_m, goal_time_s, notes) values ('Bieg', '2026-11-15', 10000, 2700, 'x');
insert into public.race_results (race_id, official_time_s, lessons) select id, 2650, 'x' from public.races;
insert into public.meals (day, meal_type, name, kcal, note) values ('2026-12-20', 'breakfast', 'Owsianka', 450, 'x');
insert into public.nutrition_settings (sex, birth_year, height_cm) values ('male', 1990, 180);
select tests.clear_authentication();
-- Tabela nie przyjmuje regeneracji ze Stravy; bez tego ograniczenia (tylko w tej transakcji) wiersz odsiewa sam widok.
select throws_ok($$ insert into public.wellness_days (user_id, source, day, resting_hr) values (current_setting('tests.a')::uuid, 'strava', '2026-12-19', 45) $$,
  '23514', null, 'regeneracji ze Stravy nie da się zapisać');
alter table public.wellness_days drop constraint wellness_days_source_check;
insert into public.wellness_days (user_id, source, day, resting_hr) values (current_setting('tests.a')::uuid, 'strava', '2026-12-19', 45);
-- w: regeneracja, r: starty, d: dieta, p: tylko plan; n bez połączenia.
select tests.accept_invite('w@test.pl', tests.invite_coach('a@test.pl', 'w@test.pl', '{wellness_read}'));
select tests.accept_invite('r@test.pl', tests.invite_coach('a@test.pl', 'r@test.pl', '{races_read}'));
select tests.accept_invite('d@test.pl', tests.invite_coach('a@test.pl', 'd@test.pl', '{nutrition_read}'));
select tests.accept_invite('p@test.pl', tests.invite_coach('a@test.pl', 'p@test.pl', '{plan_read}'));

-- Liczba wierszy: regeneracja, starty, wyniki, posiłki — z widoków i z tabel (z ustawieniami żywienia).
create function pg_temp.views() returns text language sql as $$
  select concat_ws(' ', (select count(*) from public.linked_wellness_days), (select count(*) from public.linked_races),
    (select count(*) from public.linked_race_results), (select count(*) from public.linked_meals)) $$;
create function pg_temp.tables() returns text language sql as $$
  select concat_ws(' ', (select count(*) from public.wellness_days), (select count(*) from public.races),
    (select count(*) from public.race_results), (select count(*) from public.meals), (select count(*) from public.nutrition_settings)) $$;
grant execute on function pg_temp.views(), pg_temp.tables() to authenticated;

-- 1. Zamknięte listy kolumn, tylko odczyt.
select columns_are('public', 'linked_wellness_days', array['id', 'user_id', 'day', 'source', 'weight_kg', 'sleep_minutes', 'resting_hr', 'hrv_ms',
  'steps', 'created_at', 'updated_at'], 'linked_wellness_days: lista kolumn');
select columns_are('public', 'linked_races', array['id', 'user_id', 'name', 'race_date', 'distance_m', 'priority', 'status', 'goal_time_s',
  'created_at', 'updated_at'], 'linked_races: lista kolumn');
select columns_are('public', 'linked_race_results', array['id', 'user_id', 'race_id', 'official_time_s', 'created_at', 'updated_at'],
  'linked_race_results: lista kolumn');
select columns_are('public', 'linked_meals', array['id', 'user_id', 'day', 'meal_type', 'eaten_at', 'food_id', 'recipe_id', 'name', 'grams',
  'servings', 'amount_unit', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'sugar_g', 'fiber_g', 'sodium_mg', 'created_at', 'updated_at'],
  'linked_meals: lista kolumn');
select is_empty($$ select table_name, grantee, privilege_type from information_schema.role_table_grants
  where table_schema = 'public' and table_name like 'linked\_%' and grantee in ('anon', 'authenticated', 'PUBLIC')
    and not (grantee = 'authenticated' and privilege_type = 'SELECT') $$, 'widoki: tylko odczyt i tylko po zalogowaniu');

-- 2. Właściciel czyta tabele (także wiersz ze Stravy), widoki są dla trenera.
select tests.authenticate_as('a@test.pl');
select is(pg_temp.tables(), '2 1 1 1 1', 'sportowiec czyta swoje tabele');
select is(pg_temp.views(), '0 0 0 0', 'widoki nie pokazują własnych wierszy');

-- 3. Każde uprawnienie otwiera tylko swój widok, tabel nie otwiera żadne.
select tests.authenticate_as('w@test.pl');
select is(pg_temp.views(), '1 0 0 0', 'wellness_read: tylko regeneracja');
select is((select array_agg(source::text)::text from public.linked_wellness_days), '{manual}', 'wellness_read: bez wiersza ze Stravy');
select is((select resting_hr::int from public.linked_wellness_days), 44, 'wellness_read: tętno spoczynkowe');
select is(pg_temp.tables(), '0 0 0 0 0', 'wellness_read: tabele tylko właściciela');
select throws_ok($$ update public.linked_wellness_days set steps = 1 $$, '42501', null, 'wellness_read: bez zmian przez widok');
select tests.authenticate_as('r@test.pl');
select is(pg_temp.views(), '0 1 1 0', 'races_read: tylko starty i wyniki');
select is((select goal_time_s || ' ' || official_time_s from public.linked_races r join public.linked_race_results w on w.race_id = r.id), '2700 2650',
  'races_read: cel i wynik');
select is(pg_temp.tables(), '0 0 0 0 0', 'races_read: tabele tylko właściciela');
select throws_ok($$ delete from public.linked_races $$, '42501', null, 'races_read: bez usuwania przez widok');
select throws_ok($$ update public.linked_race_results set official_time_s = 1 $$, '42501', null, 'races_read: bez zmiany wyniku przez widok');
select tests.authenticate_as('d@test.pl');
select is(pg_temp.views(), '0 0 0 1', 'nutrition_read: tylko posiłki');
select is((select kcal::int from public.linked_meals), 450, 'nutrition_read: wartości posiłku');
select is(pg_temp.tables(), '0 0 0 0 0', 'nutrition_read: tabele, w tym ustawienia żywienia, tylko właściciela');
select throws_ok($$ insert into public.linked_meals (day, meal_type, name) values ('2026-12-21', 'snack', 'x') $$, '42501', null,
  'nutrition_read: bez dopisywania przez widok');
select tests.authenticate_as('p@test.pl');
select is(pg_temp.views(), '0 0 0 0', 'inne uprawnienie: widoki puste');
select is(pg_temp.tables(), '0 0 0 0 0', 'inne uprawnienie: tabele puste');

-- 4. Obcy i niezalogowany.
select tests.authenticate_as('n@test.pl');
select is(pg_temp.views(), '0 0 0 0', 'obcy: widoki puste');
select is(pg_temp.tables(), '0 0 0 0 0', 'obcy: tabele puste');
select tests.authenticate_as_anon();
select throws_ok($$ select 1 from public.linked_wellness_days $$, '42501', null, 'anon: bez regeneracji');
select throws_ok($$ select 1 from public.linked_races $$, '42501', null, 'anon: bez startów');
select throws_ok($$ select 1 from public.linked_race_results $$, '42501', null, 'anon: bez wyników');
select throws_ok($$ select 1 from public.linked_meals $$, '42501', null, 'anon: bez posiłków');

-- 5. Zawężenie i koniec połączenia działają od razu.
select tests.clear_authentication();
select tests.accept_invite('n@test.pl', tests.invite_coach('a@test.pl', 'n@test.pl', '{wellness_read,races_read,nutrition_read}'));
select tests.authenticate_as('n@test.pl');
select is(pg_temp.views(), '1 1 1 1', 'pełny zakres: cztery widoki');
select is(pg_temp.tables(), '0 0 0 0 0', 'pełny zakres: tabele tylko właściciela');
select tests.authenticate_as('a@test.pl');
update public.coach_links set permissions = '{races_read}' where coach_id = tests.user_id('n@test.pl');
select tests.authenticate_as('n@test.pl');
select is(pg_temp.views(), '0 1 1 0', 'po zawężeniu: tylko starty');
select tests.authenticate_as('a@test.pl');
update public.coach_links set status = 'revoked';
select is((select count(*)::int from public.coach_links where status = 'active'), 0, 'sportowiec kończy wszystkie połączenia');
select tests.authenticate_as('n@test.pl');
select is(pg_temp.views(), '0 0 0 0', 'po zakończeniu: widoki puste');
select is(pg_temp.tables(), '0 0 0 0 0', 'po zakończeniu: tabele puste');
select tests.authenticate_as('w@test.pl');
select is(pg_temp.views(), '0 0 0 0', 'po zakończeniu: regeneracja niewidoczna');
select tests.authenticate_as('r@test.pl');
select is(pg_temp.views(), '0 0 0 0', 'po zakończeniu: starty niewidoczne');
select tests.authenticate_as('d@test.pl');
select is(pg_temp.views(), '0 0 0 0', 'po zakończeniu: posiłki niewidoczne');
select * from finish();
rollback;
