-- Zaproszenie trenera do planu siłowego (20261214120100): sportowiec A zaprasza trenera C; D to obcy adres.
-- Tylko uprawnienia strength_read + strength_write, przyjęcie z potwierdzeniem warunków (legal_events),
-- ogólne zaproszenia dalej zamknięte, trener nie widzi danych spoza planu siłowego, cofnięcie działa od razu.
begin;
select plan(22);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('c@test.pl');
select tests.grant_consents('c@test.pl');
select tests.create_user('d@test.pl');
select tests.grant_consents('d@test.pl');
select tests.create_user('young@test.pl', null);

select tests.authenticate_as('a@test.pl');
select set_config('tests.a', auth.uid()::text, true);
insert into public.strength_programs (title, weeks) values ('A program', 4);
insert into public.wellness_days (day, resting_hr, hrv_ms) values ('2026-12-10', 44, 70);
insert into public.activities (source, started_at, local_date, distance_m, title)
  values ('gpx', '2026-12-10 07:00+01', '2026-12-10', 8000, 'A run');

-- 1. Tworzenie: tylko zakres siłowy; ogólne RPC dalej zamknięte.
select throws_ok($$ select public.create_coach_invite('c@test.pl') $$, '42501', null,
  'ogólne zaproszenie trenera dalej zamknięte dla klienta');
select set_config('tests.token', (select token from public.create_strength_coach_invite('C@test.pl')), true);
select is((select permissions::text from public.coach_links), '{strength_read,strength_write}',
  'zaproszenie ma tylko uprawnienia do planu siłowego');
select is((select status::text || ' ' || invited_email from public.coach_links), 'pending c@test.pl',
  'sportowiec widzi oczekujące zaproszenie (adres małymi literami)');
select throws_ok($$ select public.create_strength_coach_invite('A@test.pl') $$, '22023', null,
  'nie da się zaprosić samego siebie');
select throws_ok($$ select public.create_strength_coach_invite('bez-malpy') $$, '22023', null, 'zły adres e-mail');

-- 2. Przyjęcie: tylko zaproszony adres, tylko z potwierdzeniem warunków, token jednorazowy.
select tests.authenticate_as('d@test.pl');
select throws_ok(format('select public.accept_strength_coach_invite(%L, %L, %L)',
  current_setting('tests.token'), '2026-12-14', repeat('a', 64)), '22023', null, 'inny adres e-mail nie przyjmie');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.strength_programs), 0, 'przed przyjęciem trener nie widzi planu');
select throws_ok(format('select public.accept_strength_coach_invite(%L, %L, %L)',
  current_setting('tests.token'), '', repeat('a', 64)), '22023', null, 'bez wersji warunków nie przyjmie');
select throws_ok(format('select public.accept_strength_coach_invite(%L, %L, %L)',
  current_setting('tests.token'), '2026-12-14', 'nie-hash'), '22023', null, 'bez skrótu treści warunków nie przyjmie');
select lives_ok(format('select public.accept_strength_coach_invite(%L, %L, %L)',
  current_setting('tests.token'), '2026-12-14', repeat('A', 64)), 'trener przyjmuje i potwierdza warunki');
select is((select event_type::text || ' ' || document_version || ' ' || (metadata ->> 'coach_link_id')
           from public.legal_events where event_type = 'coach_terms_confirmed'),
  'coach_terms_confirmed 2026-12-14 ' || (select id::text from public.coach_links),
  'potwierdzenie warunków zapisane w legal_events z id połączenia');
select throws_ok(format('select public.accept_strength_coach_invite(%L, %L, %L)',
  current_setting('tests.token'), '2026-12-14', repeat('a', 64)), '22023', null, 'token jest jednorazowy');

-- 3. Trener widzi i układa tylko plan siłowy.
select is((select count(*)::int from public.strength_programs), 1, 'trener widzi program sportowca');
select lives_ok(format($f$ insert into public.strength_programs (athlete_id, title) values (%L, 'Od trenera') $f$,
  current_setting('tests.a')), 'trener układa program sportowcowi');
select is((select count(*)::int from public.wellness_days), 0, 'trener nie widzi regeneracji (tętno, HRV)');
select is((select count(*)::int from public.activities), 0, 'trener nie widzi aktywności ani tras');

-- 4. Ogólne zaproszenie (np. z serwera) nie przejdzie przez ścieżkę siłową.
select tests.clear_authentication();
select set_config('tests.general', tests.invite_coach('a@test.pl', 'd@test.pl'), true);
select tests.authenticate_as('d@test.pl');
select throws_ok(format('select public.accept_strength_coach_invite(%L, %L, %L)',
  current_setting('tests.general'), '2026-12-14', repeat('a', 64)), '22023', null,
  'zaproszenie z szerszym zakresem nie przejdzie przez ścieżkę planu siłowego');

-- 5. Cofnięcie przez sportowca działa od razu.
select tests.authenticate_as('a@test.pl');
select lives_ok($$ update public.coach_links set status = 'revoked' where invited_email = 'c@test.pl' $$,
  'sportowiec cofa dostęp trenera');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.strength_programs), 0, 'po cofnięciu trener nie widzi planu');
select throws_ok(format($f$ insert into public.strength_programs (athlete_id, title) values (%L, 'x') $f$,
  current_setting('tests.a')), '42501', null, 'po cofnięciu trener nie ułoży programu');

-- 6. Konto bez potwierdzenia wieku i anon.
select tests.authenticate_as('young@test.pl');
select throws_ok($$ select public.create_strength_coach_invite('c@test.pl') $$, '42501', null,
  'konto bez potwierdzenia 16+ nie zaprasza');
select tests.authenticate_as_anon();
select throws_ok($$ select public.accept_strength_coach_invite('x', '2026-12-14', repeat('a', 64)) $$, '42501', null,
  'anon nie przyjmuje zaproszeń');

select * from finish();
rollback;
