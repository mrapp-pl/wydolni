-- Zgody art. 9 w bazie (zgłoszenie #4): zapis danych zdrowotnych i żywieniowych wymaga aktualnej zgody na koncie.
-- Dwóch użytkowników, trener bez zaproszenia, wycofanie zgody, osobność zgód zdrowia i żywienia.
begin;
select plan(18);

select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');
select tests.create_user('c@test.pl');

-- 1. Bez zgody: żaden zapis (INSERT) do tabel z zakresu zgód.
select tests.authenticate_as('a@test.pl');
select throws_ok($$ insert into public.wellness_days (day, mood, energy) values ('2026-11-02', 4, 3) $$, '42501', null,
  'bez zgody zdrowotnej: wellness_days odrzucone');
select throws_ok($$ insert into public.meals (day, meal_type, name, kcal) values ('2026-11-02', 'breakfast', 'owsianka', 300) $$, '42501', null,
  'bez zgody żywieniowej: meals odrzucone');
select throws_ok($$ insert into public.water_days (day, ml) values ('2026-11-02', 500) $$, '42501', null,
  'bez zgody żywieniowej: water_days odrzucone');
select throws_ok($$ insert into public.nutrition_days (day, kind) values ('2026-11-02', 'easy') $$, '42501', null,
  'bez zgody żywieniowej: nutrition_days odrzucone');

-- 2. Zgoda przez record_consent (jak w aplikacji) otwiera tylko swój zakres.
select lives_ok($$ select public.record_consent('health_data', true, 'v1', repeat('a', 64), 'web') $$, 'A wyraża zgodę zdrowotną');
select lives_ok($$ insert into public.wellness_days (day, mood, energy) values ('2026-11-02', 4, 3) $$,
  'ze zgodą zdrowotną: wellness_days przyjęte');
select throws_ok($$ insert into public.meals (day, meal_type, name, kcal) values ('2026-11-02', 'breakfast', 'owsianka', 300) $$, '42501', null,
  'zgoda zdrowotna nie otwiera żywienia');
select lives_ok($$ select public.record_consent('nutrition_data', true, 'v1', repeat('b', 64), 'web') $$, 'A wyraża zgodę żywieniową');
select lives_ok($$ insert into public.meals (day, meal_type, name, kcal) values ('2026-11-02', 'breakfast', 'owsianka', 300) $$,
  'ze zgodą żywieniową: meals przyjęte');
select lives_ok($$ update public.meals set kcal = 350 where name = 'owsianka' $$, 'ze zgodą: aktualizacja przyjęta');

-- 3. Użytkownik B bez zgody nie zapisze, A nie wpłynie na B; trener bez zaproszenia nic nie widzi.
select tests.authenticate_as('b@test.pl');
select throws_ok($$ insert into public.wellness_days (day, mood, energy) values ('2026-11-02', 2, 2) $$, '42501', null,
  'zgoda A nie działa dla B');
select is((select count(*)::int from public.wellness_days) + (select count(*)::int from public.meals), 0, 'B nie widzi danych A');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.wellness_days) + (select count(*)::int from public.meals), 0,
  'trener bez zaproszenia nie widzi danych A');
select throws_ok(
  format('insert into public.wellness_days (user_id, day, mood, energy) values (%L, %L, 1, 1)', tests.user_id('a@test.pl'), '2026-11-03'),
  '42501', null, 'trener nie wpisze danych A, nawet gdy A ma zgodę');

-- 4. Wycofanie zgody (nowszy wiersz): zapis i aktualizacja znowu zamknięte, odczyt własnych danych zostaje.
select tests.clear_authentication();
insert into public.consents (user_id, purpose, granted, document_version, text_hash, channel, created_at)
  values (tests.user_id('a@test.pl'), 'nutrition_data', false, 'v1', repeat('c', 64), 'web', now() + interval '1 minute');
select tests.authenticate_as('a@test.pl');
select throws_ok($$ insert into public.meals (day, meal_type, name, kcal) values ('2026-11-03', 'breakfast', 'kolacja', 500) $$, '42501', null,
  'po wycofaniu zgody żywieniowej: zapis odrzucony');
select is_empty($$ update public.meals set kcal = 400 where name = 'owsianka' returning id $$,
  'po wycofaniu zgody: aktualizacja nie zmienia wierszy');
select is((select count(*)::int from public.meals), 1, 'po wycofaniu: własne dane nadal do odczytu');
select lives_ok($$ insert into public.wellness_days (day, mood, energy) values ('2026-11-04', 5, 5) $$,
  'wycofanie żywieniowej nie zamyka zdrowotnej');

select * from finish();
rollback;
