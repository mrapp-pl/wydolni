-- Dwóch biegaczy nie widzi się nawzajem i nie może zmienić cudzych danych.
begin;
select plan(21);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('b@test.pl');
select tests.grant_consents('b@test.pl');

-- Każdy biegacz zapisuje komplet danych jako on sam (przez RLS).
create function pg_temp.seed_runner(p_label text) returns void language plpgsql as $$
declare
  v_shoe uuid; v_race uuid; v_plan uuid; v_activity uuid; v_food uuid; v_recipe uuid;
begin
  insert into public.shoes (brand, model) values ('Brand', p_label) returning id into v_shoe;
  insert into public.races (name, race_date, distance_m) values (p_label || ' race', '2026-12-06', 10000) returning id into v_race;
  insert into public.plan_days (day, title, race_id) values ('2026-11-03', p_label || ' plan', v_race) returning id into v_plan;
  insert into public.activities (source, started_at, local_date, distance_m, title, plan_day_id, shoe_id)
    values ('fit', '2026-11-03 07:00+01', '2026-11-03', 10000, p_label || ' run', v_plan, v_shoe) returning id into v_activity;
  insert into public.activity_streams (activity_id, format, storage_path)
    values (v_activity, 'fit', auth.uid() || '/' || v_activity || '/run.fit');
  insert into public.race_results (race_id, official_time_s) values (v_race, 2400);
  insert into public.athlete_zones (valid_from, source, hr_max) values ('2026-11-01', 'manual', 190);
  insert into public.wellness_days (day, weight_kg, hrv_ms) values ('2026-11-03', 70, 60);
  insert into public.foods (source, name, kcal_per_100g, owner_id) values ('user', p_label || ' food', 100, auth.uid())
    returning id into v_food;
  insert into public.recipes (name) values (p_label || ' recipe') returning id into v_recipe;
  insert into public.meals (day, meal_type, name, food_id, recipe_id, grams)
    values ('2026-11-03', 'breakfast', p_label || ' meal', v_food, v_recipe, 100);
end;
$$;
grant execute on function pg_temp.seed_runner(text) to authenticated;

select tests.authenticate_as('a@test.pl');
select lives_ok($$ select pg_temp.seed_runner('A') $$, 'biegacz A zapisuje swoje dane');
select tests.authenticate_as('b@test.pl');
select lives_ok($$ select pg_temp.seed_runner('B') $$, 'biegacz B zapisuje swoje dane');

-- A widzi wyłącznie swoje wiersze w każdej tabeli z danymi użytkownika.
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.activities), 1, 'A: tylko swoje aktywności');
select is((select count(*)::int from public.activity_streams), 1, 'A: tylko swoje pliki aktywności');
select is((select count(*)::int from public.plan_days), 1, 'A: tylko swój plan');
select is((select count(*)::int from public.races), 1, 'A: tylko swoje starty');
select is((select count(*)::int from public.race_results), 1, 'A: tylko swoje wyniki');
select is((select count(*)::int from public.athlete_zones), 1, 'A: tylko swoje strefy');
select is((select count(*)::int from public.wellness_days), 1, 'A: tylko swoja regeneracja');
select is((select count(*)::int from public.meals), 1, 'A: tylko swoje posiłki');
select is((select count(*)::int from public.foods), 1, 'A: tylko swoje produkty (brak współdzielonych w teście)');
select is((select count(*)::int from public.recipes), 1, 'A: tylko swoje przepisy');
select is((select count(*)::int from public.shoes), 1, 'A: tylko swoje buty');
select is((select count(*)::int from public.coach_links), 0, 'A: brak cudzych zaproszeń');

-- Zapis cudzych danych: aktualizacja i usunięcie nie dotykają wierszy B, wstawienie za B jest odrzucane.
select is_empty($$ update public.activities set title = 'hack' where title = 'B run' returning id $$,
  'A nie zmieni aktywności B');
select is_empty($$ delete from public.wellness_days where user_id <> auth.uid() returning id $$,
  'A nie usunie regeneracji B');
select throws_ok(
  format('insert into public.activities (user_id, source, started_at, local_date) values (%L, %L, now(), current_date)',
         tests.user_id('b@test.pl'), 'manual'),
  '42501', null, 'A nie wstawi aktywności jako B'
);
select tests.clear_authentication();
select set_config('tests.b_food', (select id::text from public.foods where name = 'B food'), true);
select tests.authenticate_as('a@test.pl');
select throws_ok(
  format('insert into public.meals (day, meal_type, name, food_id) values (current_date, %L, %L, %L)',
         'snack', 'x', current_setting('tests.b_food')),
  '42501', null, 'A nie podepnie prywatnego produktu B pod swój posiłek'
);

-- Id i created_at nadaje serwer, nawet gdy klient je poda.
select tests.authenticate_as('a@test.pl');
insert into public.shoes (id, created_at, brand, model)
  values ('00000000-0000-0000-0000-000000000001', '2000-01-01', 'Brand', 'Own id');
select isnt((select id from public.shoes where model = 'Own id'), '00000000-0000-0000-0000-000000000001'::uuid,
  'id od klienta nadpisane przez serwer');
select ok((select created_at > '2020-01-01' from public.shoes where model = 'Own id'),
  'created_at od klienta nadpisane przez serwer');
select throws_ok(
  $$ update public.shoes set user_id = gen_random_uuid() where model = 'Own id' $$,
  '42501', null, 'właściciela wiersza nie da się zmienić'
);

select * from finish();
rollback;
