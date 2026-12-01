-- Cele a zgoda art. 9 (20261202090000): waga, kroki i sen wymagają zgody health_data także w bazie,
-- km na tydzień i czas na start — bez zgody (jak packages/core/src/consent-scope.ts).
begin;
select plan(12);

select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');

-- Archiwalny cel wagowy A zapisany przez serwer (np. sprzed migracji) — do sprawdzenia aktualizacji bez zgody.
insert into public.goals (user_id, kind, direction, start_value, target_value, status)
  values (tests.user_id('a@test.pl'), 'weight', 'lose', 80, 75, 'archived');

-- 1. Bez zgody: cele zdrowotne zamknięte, km na tydzień i czas na start otwarte.
select tests.authenticate_as('a@test.pl');
select throws_ok($$ insert into public.goals (kind, direction, start_value, target_value) values ('weight', 'lose', 80, 75) $$,
  '42501', null, 'bez zgody zdrowotnej: cel wagowy odrzucony');
select throws_ok($$ insert into public.goals (kind, target_value) values ('steps', 8000) $$, '42501', null,
  'bez zgody zdrowotnej: cel kroków odrzucony');
select throws_ok($$ insert into public.goals (kind, target_value) values ('sleep', 8) $$, '42501', null,
  'bez zgody zdrowotnej: cel snu odrzucony');
select lives_ok($$ insert into public.goals (kind, target_value) values ('weekly_km', 30) $$,
  'bez zgody zdrowotnej: cel km na tydzień przyjęty');
select lives_ok($$ insert into public.goals (kind, target_value) values ('race_time', 2400) $$,
  'bez zgody zdrowotnej: cel czasu na start przyjęty');
select is_empty($$ update public.goals set target_value = 70 where kind = 'weight' returning id $$,
  'bez zgody zdrowotnej: cel wagowy nie do aktualizacji');
select throws_ok($$ update public.goals set kind = 'weight', direction = 'lose' where kind = 'weekly_km' $$, '42501', null,
  'bez zgody zdrowotnej: zmiana rodzaju celu na wagowy odrzucona');

-- 2. Ze zgodą (record_consent jak w aplikacji) cele zdrowotne otwarte.
select lives_ok($$ select public.record_consent('health_data', true, 'v1', repeat('a', 64), 'web') $$, 'A wyraża zgodę zdrowotną');
select lives_ok($$ insert into public.goals (kind, direction, start_value, target_value) values ('weight', 'lose', 80, 75) $$,
  'ze zgodą zdrowotną: cel wagowy przyjęty');
select isnt_empty($$ update public.goals set target_value = 72 where kind = 'weight' and status = 'active' returning id $$,
  'ze zgodą zdrowotną: cel wagowy do aktualizacji');

-- 3. Zgoda A nie działa dla B.
select tests.authenticate_as('b@test.pl');
select throws_ok($$ insert into public.goals (kind, direction, start_value, target_value) values ('weight', 'lose', 80, 75) $$,
  '42501', null, 'zgoda A nie otwiera celu wagowego B');
select lives_ok($$ insert into public.goals (kind, target_value) values ('weekly_km', 20) $$, 'B bez zgody: cel km na tydzień przyjęty');

select * from finish();
rollback;
