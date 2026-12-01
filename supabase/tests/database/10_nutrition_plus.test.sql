-- Żywienie+: ulubione, szablony posiłków i woda widzi i zmienia tylko właściciel — nie drugi użytkownik,
-- nie trener bez zaproszenia i nie trener z pełnym zaproszeniem (łącznie z wellness_read).
begin;
select plan(20);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('b@test.pl');
select tests.grant_consents('b@test.pl');
select tests.create_user('c@test.pl');
select tests.grant_consents('c@test.pl');

select tests.authenticate_as('a@test.pl');
insert into public.foods (source, name, kcal_per_100g, owner_id, serving_g, piece_g, glycemic_index, nova_group)
  values ('user', 'A egg', 140, auth.uid(), null, 60, 0, 1);
insert into public.meals (day, meal_type, name, grams, servings, amount_unit, kcal, sugar_g, fiber_g, sodium_mg)
  values ('2026-11-03', 'breakfast', 'A egg', 120, 2, 'piece', 168, 0.4, 0, 170);
select lives_ok(
  $$ insert into public.food_favorites (food_id) select id from public.foods where name = 'A egg' $$,
  'A dodaje własny produkt do ulubionych'
);
select lives_ok(
  $$ insert into public.meal_templates (name, meal_type, items)
     values ('A breakfast', 'breakfast', '[{"name": "A egg", "grams": 120, "kcal": 168}]') $$,
  'A zapisuje szablon posiłku'
);
select lives_ok($$ insert into public.water_days (day, ml) values ('2026-11-03', 750) $$, 'A zapisuje wodę');
select is((select piece_g from public.foods where name = 'A egg'), 60.0, 'produkt ma gramaturę sztuki');
select is((select amount_unit from public.meals where name = 'A egg'), 'piece', 'posiłek pamięta jednostkę ilości');

select throws_ok(
  $$ insert into public.water_days (day, ml) values ('2026-11-04', 20000) $$,
  '23514', null, 'woda: więcej niż 10 l na dzień odrzucone'
);
select throws_ok(
  $$ insert into public.meal_templates (name, items) values ('x', '{"a": 1}') $$,
  '23514', null, 'szablon: items musi być tablicą'
);
select throws_ok(
  $$ insert into public.water_days (day, ml) values ('2026-11-03', 100) $$,
  '23505', null, 'woda: jeden wpis na dzień'
);

-- Drugi użytkownik: nic nie widzi i nic nie zmieni.
select tests.authenticate_as('b@test.pl');
insert into public.foods (source, name, kcal_per_100g, owner_id) values ('user', 'B food', 100, auth.uid());
select is((select count(*)::int from public.food_favorites), 0, 'B: nie widzi ulubionych A');
select is((select count(*)::int from public.meal_templates), 0, 'B: nie widzi szablonów A');
select is((select count(*)::int from public.water_days), 0, 'B: nie widzi wody A');
select is_empty($$ update public.water_days set ml = 0 returning id $$, 'B nie zmieni wody A');
select is_empty($$ delete from public.meal_templates returning id $$, 'B nie usunie szablonu A');
select throws_ok(
  format('insert into public.water_days (user_id, day, ml) values (%L, current_date, 250)', tests.user_id('a@test.pl')),
  '42501', null, 'B nie wstawi wody jako A'
);

-- A nie doda do ulubionych prywatnego produktu B.
select tests.clear_authentication();
select set_config('tests.b_food', (select id::text from public.foods where name = 'B food'), true);
select tests.authenticate_as('a@test.pl');
select throws_ok(
  format('insert into public.food_favorites (food_id) values (%L)', current_setting('tests.b_food')),
  '42501', null, 'A nie doda do ulubionych prywatnego produktu B'
);

-- Trener bez zaproszenia.
select tests.authenticate_as('c@test.pl');
select is(
  (select count(*)::int from public.food_favorites) + (select count(*)::int from public.meal_templates)
    + (select count(*)::int from public.water_days),
  0, 'trener bez zaproszenia: nic z żywienia+'
);

-- Trener z przyjętym zaproszeniem i wszystkimi uprawnieniami (także wellness_read) — dalej nic.
select set_config('tests.token', tests.invite_coach('a@test.pl', 'c@test.pl',
  array['activities', 'plan_read', 'plan_write', 'zones_read', 'zones_write', 'races_read', 'wellness_read']::public.coach_permission[]), true);
select lives_ok(format('select tests.accept_invite(%L, %L)', 'c@test.pl', current_setting('tests.token')), 'trener przyjmuje zaproszenie');
select is((select count(*)::int from public.water_days), 0, 'trener z wellness_read: woda niewidoczna');
select is((select count(*)::int from public.meal_templates), 0, 'trener: szablony posiłków niewidoczne');
select is((select count(*)::int from public.food_favorites), 0, 'trener: ulubione niewidoczne');

select * from finish();
rollback;
