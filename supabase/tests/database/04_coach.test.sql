-- Trener: bez zaproszenia nic; po przyjęciu tylko zakres uprawnień; po odwołaniu znowu nic.
begin;
select plan(50);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('c@test.pl');
select tests.grant_consents('c@test.pl');
select tests.create_user('d@test.pl');
select tests.grant_consents('d@test.pl');

select tests.authenticate_as('a@test.pl');
insert into public.races (name, race_date, distance_m) values ('A race', '2026-12-06', 10000);
insert into public.plan_days (day, title, athlete_note) values ('2026-11-03', 'A plan', 'nogi ciężkie');
insert into public.activities (source, started_at, local_date, distance_m, title)
  values ('gpx', '2026-11-03 07:00+01', '2026-11-03', 8000, 'A run');
insert into public.athlete_zones (valid_from, source, hr_max) values ('2026-11-01', 'lab_test', 192);
insert into public.wellness_days (day, resting_hr, hrv_ms) values ('2026-11-03', 44, 70);
insert into public.meals (day, meal_type, name) values ('2026-11-03', 'lunch', 'A meal');
insert into public.shoes (brand, model) values ('Brand', 'A shoe');

-- 1. Trener bez zaproszenia nie widzi niczego.
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.profiles where id = tests.user_id('a@test.pl')), 0, 'bez zaproszenia: profil biegacza niewidoczny');
select is((select count(*)::int from public.activities), 0, 'bez zaproszenia: aktywności niewidoczne');
select is((select count(*)::int from public.plan_days), 0, 'bez zaproszenia: plan niewidoczny');
select is((select count(*)::int from public.athlete_zones), 0, 'bez zaproszenia: strefy niewidoczne');
select is((select count(*)::int from public.races), 0, 'bez zaproszenia: starty niewidoczne');
select is((select count(*)::int from public.wellness_days), 0, 'bez zaproszenia: regeneracja niewidoczna');
select is((select count(*)::int from public.meals), 0, 'bez zaproszenia: posiłki niewidoczne');
select throws_ok(
  format('insert into public.plan_days (user_id, day, title) values (%L, current_date, %L)', tests.user_id('a@test.pl'), 'x'),
  '42501', null, 'bez zaproszenia: trener nie dopisze planu'
);
select throws_ok(
  $$ insert into public.coach_links (athlete_id, invited_email) values (auth.uid(), 'x@test.pl') $$,
  '42501', null, 'zaproszeń nie tworzy się bezpośrednio w tabeli'
);

-- 2. Zaproszenie i przyjęcie (token tylko raz, tylko na zaproszony adres).
select tests.authenticate_as('a@test.pl');
select set_config('tests.token', tests.invite_coach('a@test.pl', 'C@test.pl'), true);
select is((select status::text from public.coach_links), 'pending', 'biegacz widzi oczekujące zaproszenie');

select tests.authenticate_as('d@test.pl');
select throws_ok(
  format('select tests.accept_invite(%L, %L)', 'd@test.pl', current_setting('tests.token')),
  '22023', null, 'token nie działa dla innego adresu e-mail'
);
select tests.authenticate_as('c@test.pl');
select lives_ok(
  format('select tests.accept_invite(%L, %L)', 'c@test.pl', current_setting('tests.token')),
  'trener przyjmuje zaproszenie'
);
select throws_ok(
  format('select tests.accept_invite(%L, %L)', 'c@test.pl', current_setting('tests.token')),
  '22023', null, 'token jest jednorazowy'
);

-- 3. Trener z zaproszeniem widzi tylko dozwolone (domyślnie: aktywności, plan, strefy, starty).
select is((select count(*)::int from public.linked_profiles where id = tests.user_id('a@test.pl')), 1, 'trener widzi imię biegacza (linked_profiles)');
select is((select count(*)::int from public.activities), 1, 'trener widzi aktywności');
select is((select count(*)::int from public.plan_days), 1, 'trener widzi plan');
select is((select count(*)::int from public.athlete_zones), 1, 'trener widzi strefy');
select is((select count(*)::int from public.linked_races), 1, 'trener widzi starty');
select is((select count(*)::int from public.linked_wellness_days), 0, 'bez wellness_read regeneracja niewidoczna');
select is((select count(*)::int from public.linked_meals), 0, 'bez nutrition_read posiłki niewidoczne');
select is((select count(*)::int from public.shoes), 0, 'butów trener nie widzi');

select lives_ok($$ update public.plan_days set coach_note = 'spokojnie' where title = 'A plan' $$,
  'trener dopisuje notatkę do planu');
select throws_ok($$ update public.plan_days set athlete_note = 'x' where title = 'A plan' $$,
  '42501', null, 'trener nie zmienia notatki biegacza');

-- 3a. plan_write: trener układa plan biegacza — dodaje, zmienia, przenosi, usuwa; stanu i notatki biegacza nie dotyka.
select lives_ok(
  format('insert into public.plan_days (user_id, day, title, planned_distance_m) values (%L, %L, %L, 10000)', tests.user_id('a@test.pl'), '2026-11-05', 'C plan'),
  'plan_write: trener dodaje trening'
);
select is((select created_by from public.plan_days where title = 'C plan'), tests.user_id('c@test.pl'), 'dzień dodany przez trenera ma go jako autora');
select throws_ok(
  format('insert into public.plan_days (user_id, day, title, athlete_note) values (%L, %L, %L, %L)', tests.user_id('a@test.pl'), '2026-11-06', 'x', 'podrobiona'),
  '42501', null, 'trener nie doda dnia z notatką w imieniu biegacza'
);
select isnt_empty($$ update public.plan_days set title = 'C plan 2', description = '3x2 km', planned_distance_m = 12000 where title = 'C plan' returning id $$,
  'plan_write: trener zmienia trening');
select isnt_empty($$ update public.plan_days set day = '2026-11-07' where title = 'C plan 2' returning id $$, 'plan_write: trener przenosi trening');
select is((select updated_by from public.plan_days where title = 'C plan 2'), tests.user_id('c@test.pl'), 'zmiana trenera zapisuje go jako autora zmiany');
select is_empty($$ update public.plan_days set title = 'stale' where title = 'C plan 2' and updated_at = '2020-01-01' returning id $$,
  'nieaktualna wersja (updated_at) nie nadpisuje dnia');
select is((select athlete_note || '/' || status::text from public.plan_days where title = 'A plan'), 'nogi ciężkie/planned',
  'notatka i stan biegacza bez zmian po edycjach trenera');
select isnt_empty($$ delete from public.plan_days where title = 'C plan 2' returning id $$, 'plan_write: trener usuwa trening');

select is_empty($$ update public.activities set title = 'x' returning id $$, 'trener nie zmienia aktywności');
select throws_ok($$ update public.coach_links set permissions = '{activities,wellness_read}' $$,
  '42501', null, 'trener nie rozszerzy sobie uprawnień');

select throws_ok($$ update public.coach_links set revoked_at = now() $$,
  '42501', null, 'trener nie wpisze revoked_at bez odwołania');

-- 4. Zakres: biegacz sam tylko zawęża; poszerzenie (wellness_read) = nowa zgoda, zapisuje serwer.
select tests.authenticate_as('a@test.pl');
select throws_ok($$ update public.coach_links set revoked_at = now() $$,
  '42501', null, 'biegacz nie wpisze revoked_at bez odwołania');
select throws_ok(
  format('update public.athlete_zones set created_by = %L', tests.user_id('c@test.pl')),
  '42501', null, 'autor wersji stref jest niezmienny'
);
select throws_ok($$ update public.coach_links set permissions = permissions || '{wellness_read}'::public.coach_permission[] $$,
  '42501', null, 'biegacz nie poszerzy zakresu zwykłym UPDATE (potrzebna nowa zgoda)');
select lives_ok($$ update public.coach_links set permissions = array_remove(permissions, 'races_read') $$,
  'biegacz zawęża zakres trenera');

-- 4a. Sam plan_read: trener dalej widzi plan, ale nic w nim nie zmieni.
update public.coach_links set permissions = array_remove(permissions, 'plan_write');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.plan_days), 1, 'bez plan_write trener dalej widzi plan');
select throws_ok(
  format('insert into public.plan_days (user_id, day, title) values (%L, %L, %L)', tests.user_id('a@test.pl'), '2026-11-08', 'x'),
  '42501', null, 'bez plan_write trener nie doda treningu'
);
select is_empty($$ update public.plan_days set title = 'x' returning id $$, 'bez plan_write trener nie zmieni treningu');
select is_empty($$ delete from public.plan_days returning id $$, 'bez plan_write trener nie usunie treningu');

select tests.clear_authentication();
update public.coach_links set permissions = permissions || '{plan_write}'::public.coach_permission[]
  where athlete_id = tests.user_id('a@test.pl');
update public.coach_links set permissions = permissions || '{wellness_read}'::public.coach_permission[]
  where athlete_id = tests.user_id('a@test.pl');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.linked_wellness_days), 1, 'z wellness_read trener widzi regenerację');

-- 5. Trener nie widzi innych biegaczy.
select tests.authenticate_as('d@test.pl');
insert into public.activities (source, started_at, local_date, title) values ('manual', now(), current_date, 'D run');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.activities where title = 'D run'), 0, 'trener nie widzi niezaproszonego biegacza');

-- 6. Odwołanie zabiera dostęp.
select tests.authenticate_as('a@test.pl');
update public.coach_links set status = 'revoked';
select isnt((select revoked_at from public.coach_links), null, 'odwołanie wpisuje revoked_at');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.activities) + (select count(*)::int from public.plan_days), 0,
  'po odwołaniu trener nie widzi niczego');
select throws_ok(
  format('insert into public.plan_days (user_id, day, title) values (%L, %L, %L)', tests.user_id('a@test.pl'), '2026-11-08', 'x'),
  '42501', null, 'po odwołaniu trener nie doda treningu'
);
select is_empty($$ update public.plan_days set title = 'x' returning id $$, 'po odwołaniu trener nie zmieni treningu');
select is_empty($$ delete from public.plan_days returning id $$, 'po odwołaniu trener nie usunie treningu');

select * from finish();
rollback;
