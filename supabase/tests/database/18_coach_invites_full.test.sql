-- Pełne zaproszenia trener ↔ sportowiec (20261221090000 + 20261221090100, decyzja właściciela 21.12.2026).
-- Sportowiec A zaprasza trenera C (pełny zakres), trener C zaprasza sportowca B (B wybiera zakres), R — trener
-- z zakresem bez diety (potem cofnięty), N — trener bez zaproszenia, X — obcy adres, young — konto bez 16+.
begin;
select plan(89);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('b@test.pl');
select tests.grant_consents('b@test.pl');
select tests.create_user('c@test.pl');
select tests.create_user('r@test.pl');
select tests.create_user('n@test.pl');
select tests.create_user('x@test.pl');
select tests.create_user('young@test.pl', null);

-- Dane sportowca A (wszystkie obszary) i sportowca B (dieta i regeneracja).
select tests.authenticate_as('a@test.pl');
select set_config('tests.a', auth.uid()::text, true);
insert into public.activities (source, started_at, local_date, distance_m, avg_hr, title)
  values ('gpx', '2026-12-20 07:00+01', '2026-12-20', 10000, 148, 'A run');
insert into public.wellness_days (day, resting_hr, hrv_ms, sleep_minutes, weight_kg, steps)
  values ('2026-12-20', 44, 70, 450, 70.5, 9000);
insert into public.meals (day, meal_type, name, kcal) values ('2026-12-20', 'breakfast', 'Owsianka', 450);
insert into public.nutrition_days (day, kind) values ('2026-12-20', 'easy');
insert into public.nutrition_settings (sex, birth_year, height_cm) values ('male', 1990, 180);
insert into public.water_days (day, ml) values ('2026-12-20', 2000);
insert into public.plan_days (day, title) values ('2026-12-22', 'Spokojnie 8 km');
insert into public.races (name, race_date, distance_m) values ('Półmaraton', '2027-04-04', 21097.5);
insert into public.athlete_zones (valid_from, source, hr_max) values ('2026-12-01', 'manual', 190);
insert into public.strength_programs (title, weeks) values ('A program', 4);

select tests.authenticate_as('b@test.pl');
select set_config('tests.b', auth.uid()::text, true);
insert into public.meals (day, meal_type, name, kcal) values ('2026-12-20', 'lunch', 'Makaron B', 700);
insert into public.wellness_days (day, resting_hr) values ('2026-12-20', 50);

-- Wiersz Stravy A (zapisuje go tylko serwer).
select tests.clear_authentication();
insert into public.activities (user_id, source, started_at, local_date, distance_m, title, source_synced_at, source_expires_at)
  values (current_setting('tests.a')::uuid, 'strava', '2026-12-19 07:00+01', '2026-12-19', 5000, 'Strava run',
          now(), now() + interval '6 days');

-- 1. Sportowiec zaprasza trenera: zgoda zapisana na serwerze, zakres walidowany.
select tests.authenticate_as('a@test.pl');
select throws_ok($$ select public.invite_coach('c@test.pl', '{activities}', '', repeat('a', 64)) $$, '22023', null,
  'bez wersji zgody nie powstaje zaproszenie');
select throws_ok($$ select public.invite_coach('c@test.pl', '{activities}', 'ZGODA-TRENER-PELNA@0.1-beta', 'nie-hash') $$, '22023', null,
  'bez skrótu treści zgody nie powstaje zaproszenie');
select throws_ok($$ select public.invite_coach('c@test.pl', '{activities}', 'ZGODA-TRENER-PELNA@9.9', repeat('a', 64)) $$, '22023', null,
  'nieznana wersja zgody odrzucona (lista dozwolonych wersji)');
select throws_ok($$ select public.invite_coach('c@test.pl', '{activities}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) $$, '22023', null,
  'warunki trenera nie zastąpią zgody sportowca');
select throws_ok($$ select public.invite_coach('c@test.pl', '{}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '22023', null,
  'pusty zakres odrzucony');
select throws_ok($$ select public.invite_coach('c@test.pl', '{zones_write}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '22023', null,
  'zones_write spoza dozwolonego zakresu odrzucone');
select throws_ok($$ select public.invite_coach('c@test.pl', '{plan_write}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '22023', null,
  'edycja planu bez podglądu odrzucona');
select throws_ok($$ select public.invite_coach('A@test.pl', '{activities}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '22023', null,
  'nie da się zaprosić samego siebie');
select set_config('tests.full', (select token from public.invite_coach('C@test.pl',
  '{nutrition_read,activities,plan_read,plan_write,zones_read,races_read,wellness_read,strength_read,strength_write,activities}',
  'ZGODA-TRENER-PELNA@0.1-beta', repeat('B', 64))), true);
select is((select permissions::text || ' ' || direction::text || ' ' || status::text from public.coach_links),
  '{activities,plan_read,plan_write,zones_read,races_read,wellness_read,strength_read,strength_write,nutrition_read} athlete_invites_coach pending',
  'zakres posortowany bez powtórzeń, kierunek „sportowiec zaprasza”');
select is((select document_version || ' ' || document_hash || ' ' || (metadata ->> 'coach_link_id') || ' ' || (metadata ->> 'direction')
           from public.legal_events where event_type = 'coach_sharing_consented'),
  'ZGODA-TRENER-PELNA@0.1-beta ' || repeat('b', 64) || ' ' || (select id::text from public.coach_links) || ' athlete_invites_coach',
  'zgoda sportowca w legal_events: wersja, SHA-256, id połączenia, kierunek');
select is((select jsonb_array_length(metadata -> 'permissions') from public.legal_events where event_type = 'coach_sharing_consented'), 9,
  'zgoda zapisuje zakres (9 uprawnień)');

-- 2. Podgląd dla anon: tylko ważność, kierunek, zamaskowany adres, imię zapraszającego.
select tests.authenticate_as_anon();
select is((select row(valid, direction, email_masked, inviter_name)::text from public.coach_invite_preview(current_setting('tests.full'))),
  '(t,athlete_invites_coach,c***@t***.pl,a)', 'anon widzi tylko: ważne, kierunek, adres zamaskowany, imię zapraszającego');
select is((select row(valid, direction, email_masked, inviter_name)::text from public.coach_invite_preview(repeat('0', 64))),
  '(f,,,)', 'zły token: tylko „nieważne”, bez innych pól');
select is((select count(*)::int from public.coach_invite_preview('nie-token')), 1, 'zły format tokenu: jeden wiersz „nieważne”');
select throws_ok(format('select * from public.coach_invite_details(%L)', current_setting('tests.full')), '42501', null,
  'anon nie czyta szczegółów zaproszenia');
select throws_ok($$ select public.invite_coach('c@test.pl', '{activities}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '42501', null,
  'anon nie tworzy zaproszeń');
select throws_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.full'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  '42501', null, 'anon nie przyjmuje zaproszeń');

-- 3. Zgodność adresu tylko dla serwera (service_role); klient nie ma dostępu.
select ok(not has_function_privilege('anon', 'public.coach_invite_email_matches(text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.coach_invite_email_matches(text, text)', 'execute')
  and has_function_privilege('service_role', 'public.coach_invite_email_matches(text, text)', 'execute'),
  'sprawdzenie adresu wywoła tylko service_role');
select tests.clear_authentication();
select ok(public.coach_invite_email_matches(current_setting('tests.full'), ' C@Test.pl '), 'zgodny adres (wielkość liter, spacje)');
select ok(not public.coach_invite_email_matches(current_setting('tests.full'), 'x@test.pl'), 'inny adres nie pasuje');

-- 4. Przyjęcie przez trenera: tylko zaproszony adres, tylko z warunkami.
select tests.authenticate_as('x@test.pl');
select is((select count(*)::int from public.coach_invite_details(current_setting('tests.full'))), 0,
  'inne konto nie widzi szczegółów zaproszenia');
select throws_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.full'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  '22023', null, 'inny adres e-mail nie przyjmie zaproszenia');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.linked_meals), 0, 'przed przyjęciem trener nie widzi diety');
select is((select direction || ' ' || inviter_name || ' ' || cardinality(permissions) from public.coach_invite_details(current_setting('tests.full'))),
  'athlete_invites_coach a 9', 'zaproszony trener widzi kierunek, zapraszającego i zakres');
select throws_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.full'), '', repeat('a', 64)),
  '22023', null, 'bez warunków trenera nie przyjmie');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.full'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  'trener przyjmuje i potwierdza warunki');
select is((select count(*)::int from public.legal_events where event_type = 'coach_terms_confirmed'
           and metadata ->> 'coach_link_id' = (select id::text from public.coach_links where athlete_id = current_setting('tests.a')::uuid)),
  1, 'potwierdzenie warunków w legal_events z id połączenia');
select throws_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.full'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  '22023', null, 'token jest jednorazowy');

-- 5. Trener z pełnym zakresem: wszystko A poza Stravą; nic z B.
select is((select array_agg(title order by title)::text from public.activities), '{"A run"}',
  'trener widzi trening z tętnem, ale nie wiersz Stravy');
select is((select count(*)::int from public.linked_wellness_days where user_id = current_setting('tests.a')::uuid), 1, 'trener widzi regenerację A');
select is((select count(*)::int from public.linked_meals where user_id = current_setting('tests.a')::uuid), 1, 'trener widzi posiłki A');
select is((select count(*)::int from public.nutrition_days), 1, 'trener widzi ustawienia dnia żywienia A');
select is((select count(*)::int from public.nutrition_settings), 0, 'ustawienia żywienia widzi tylko A');
select is((select count(*)::int from public.water_days), 1, 'trener widzi wodę A');
select is((select count(*)::int from public.linked_races), 1, 'trener widzi starty A');
select is((select count(*)::int from public.athlete_zones), 1, 'trener widzi strefy A');
select is((select count(*)::int from public.strength_programs), 1, 'trener widzi plan siłowy A');
select lives_ok(format($f$ insert into public.plan_days (user_id, day, title, coach_note) values (%L, '2026-12-23', 'Rytm', 'Lekko') $f$,
  current_setting('tests.a')), 'trener dopisuje dzień planu z notatką trenera');
select is((select count(*)::int from public.plan_days), 2, 'trener widzi plan biegowy A');
select is((select count(*)::int from public.linked_meals where user_id = current_setting('tests.b')::uuid), 0, 'trener nie widzi diety B');
select throws_ok(format($f$ insert into public.meals (user_id, day, meal_type, name) values (%L, '2026-12-21', 'snack', 'x') $f$,
  current_setting('tests.a')), '42501', null, 'dieta tylko do odczytu: trener nie dopisze posiłku');
update public.water_days set ml = 1 where user_id = current_setting('tests.a')::uuid;
select tests.authenticate_as('a@test.pl');
select is((select ml from public.water_days), 2000, 'trener nie zmieni wpisu wody');

-- 6. Trener bez zaproszenia nie widzi niczego.
select tests.authenticate_as('n@test.pl');
select is((select count(*)::int from public.linked_meals) + (select count(*)::int from public.linked_wellness_days)
  + (select count(*)::int from public.activities) + (select count(*)::int from public.water_days), 0,
  'trener bez zaproszenia nie widzi diety, regeneracji ani treningów');

-- 7. Dieta tylko z nutrition_read; cofnięcie działa od razu.
select tests.authenticate_as('a@test.pl');
select set_config('tests.r', (select token from public.invite_coach('r@test.pl', '{activities,wellness_read}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('c', 64))), true);
select tests.authenticate_as('r@test.pl');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.r'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  'trener R przyjmuje zakres bez diety');
select is((select count(*)::int from public.activities), 1, 'R widzi treningi A');
select is((select count(*)::int from public.linked_meals) + (select count(*)::int from public.water_days)
  + (select count(*)::int from public.nutrition_days) + (select count(*)::int from public.nutrition_settings), 0,
  'bez nutrition_read trener nie widzi diety');
select tests.authenticate_as('a@test.pl');
select lives_ok($$ update public.coach_links set status = 'revoked' where invited_email = 'r@test.pl' $$, 'A cofa dostęp R');
select tests.authenticate_as('r@test.pl');
select is((select count(*)::int from public.activities) + (select count(*)::int from public.linked_wellness_days), 0,
  'po cofnięciu R nie widzi niczego');

-- 8. Trener zaprasza sportowca: warunki przy tworzeniu, B wybiera zakres i wyraża zgodę przy przyjęciu.
select tests.authenticate_as('c@test.pl');
select throws_ok($$ select public.invite_athlete('b@test.pl', '{plan_read}', '', repeat('a', 64)) $$, '22023', null,
  'bez warunków trener nie zaprosi');
select throws_ok($$ select public.invite_athlete('b@test.pl', '{plan_read}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '22023', null,
  'zgoda sportowca nie zastąpi warunków trenera');
select set_config('tests.toB', (select token from public.invite_athlete('B@test.pl',
  '{activities,plan_read,plan_write,wellness_read,nutrition_read}', 'TRN-WARUNKI-002@0.1', repeat('d', 64))), true);
select is((select count(*)::int from public.legal_events where event_type = 'coach_terms_confirmed'
           and metadata ->> 'direction' = 'coach_invites_athlete'), 1, 'warunki trenera zapisane przy tworzeniu zaproszenia');
select is((select (athlete_id is null)::text || ' ' || status::text from public.coach_links where invited_email = 'b@test.pl'), 'true pending',
  'trener widzi swoje oczekujące zaproszenie bez sportowca');
select tests.authenticate_as_anon();
select is((select row(valid, direction, email_masked, inviter_name)::text from public.coach_invite_preview(current_setting('tests.toB'))),
  '(t,coach_invites_athlete,b***@t***.pl,c)', 'podgląd zaproszenia od trenera');
select tests.authenticate_as('a@test.pl');
select throws_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB'), '{plan_read}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)),
  '22023', null, 'inny adres e-mail nie przyjmie zaproszenia trenera');
select tests.authenticate_as('b@test.pl');
select throws_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB'), '{plan_read}', '', repeat('a', 64)),
  '22023', null, 'bez zgody sportowca nie przyjmie');
select throws_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB'), '{strength_read}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)),
  '22023', null, 'zakres szerszy niż propozycja trenera odrzucony');
select throws_ok(format('select public.accept_coach_invite(%L)', current_setting('tests.toB')), '42501', null,
  'ogólne RPC przyjęcia dalej zamknięte dla klienta');
select throws_ok(format('select public.accept_strength_coach_invite(%L, %L, %L)', current_setting('tests.toB'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  '22023', null, 'zaproszenie od trenera nie przejdzie przez ścieżkę siłową');
select lives_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB'), '{plan_read,nutrition_read}',
  'ZGODA-TRENER-PELNA@0.1-beta', repeat('e', 64)), 'B przyjmuje z węższym zakresem i zgodą');
select is((select permissions::text || ' ' || status::text || ' ' || (athlete_id = auth.uid())::text from public.coach_links
           where invited_email = 'b@test.pl'), '{plan_read,nutrition_read} active true', 'połączenie aktywne z zakresem wybranym przez B');
select is((select document_hash || ' ' || (metadata -> 'permissions')::text from public.legal_events where event_type = 'coach_sharing_consented'),
  repeat('e', 64) || ' ["plan_read", "nutrition_read"]', 'zgoda B zapisana z zakresem');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.linked_meals where user_id = current_setting('tests.b')::uuid), 1, 'C widzi dietę B');
select is((select count(*)::int from public.linked_wellness_days where user_id = current_setting('tests.b')::uuid), 0,
  'C nie widzi regeneracji B (B jej nie udostępnił)');

-- 9. Wygasły token: nie przyjmie i podgląd mówi „nieważne”.
select set_config('tests.expired', (select token from public.invite_athlete('x@test.pl', '{plan_read}', 'TRN-WARUNKI-002@0.1', repeat('a', 64))), true);
select tests.clear_authentication();
update public.coach_links set expires_at = now() - interval '1 minute' where invited_email = 'x@test.pl';
select tests.authenticate_as('x@test.pl');
select throws_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.expired'), '{plan_read}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)),
  '22023', null, 'wygasłe zaproszenie nie działa');
select is((select valid from public.coach_invite_preview(current_setting('tests.expired'))), false, 'podgląd wygasłego: nieważne');

-- 10. Nowe zaproszenie tej samej pary zastępuje poprzedni zakres (siłownia bez diety).
select tests.authenticate_as('a@test.pl');
select set_config('tests.narrow', (select token from public.invite_coach('c@test.pl', '{strength_read,strength_write}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('f', 64))), true);
select tests.authenticate_as('c@test.pl');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.narrow'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  'trener przyjmuje nowe, węższe zaproszenie');
select is((select count(*)::int from public.linked_meals where user_id = current_setting('tests.a')::uuid), 0,
  'po zastąpieniu zakresu trener nie widzi diety A');
select is((select count(*)::int from public.strength_programs where athlete_id = current_setting('tests.a')::uuid), 1,
  'po zastąpieniu zakresu trener dalej widzi plan siłowy A');

-- 11. Limit oczekujących, konto bez 16+, niezmienny sportowiec w połączeniu.
select tests.authenticate_as('n@test.pl');
select lives_ok($$ select public.invite_athlete('p' || g || '@test.pl', '{plan_read}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) from generate_series(1, 10) g $$,
  'trener tworzy 10 oczekujących zaproszeń');
select throws_ok($$ select public.invite_athlete('p11@test.pl', '{plan_read}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) $$, '54000', null,
  'jedenaste oczekujące zaproszenie odrzucone');
select tests.authenticate_as('young@test.pl');
select throws_ok($$ select public.invite_coach('c@test.pl', '{activities}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '42501', null,
  'konto bez potwierdzenia 16+ nie zaprasza trenera');
select throws_ok($$ select public.invite_athlete('c@test.pl', '{activities}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) $$, '42501', null,
  'konto bez potwierdzenia 16+ nie zaprasza sportowca');
select tests.clear_authentication();
select throws_ok(format($f$ update public.coach_links set athlete_id = %L where invited_email = 'b@test.pl' $f$, current_setting('tests.a')),
  '42501', null, 'sportowiec w połączeniu jest niezmienny (także dla serwera)');

-- 11a. Zakres zmienia klient tylko w dół; oczekującego zaproszenia od trenera nie zmienia nikt.
select tests.authenticate_as('b@test.pl');
select throws_ok($$ update public.coach_links set permissions = '{plan_read,nutrition_read,wellness_read}' where invited_email = 'b@test.pl' $$,
  '42501', null, 'sportowiec nie poszerzy zakresu zwykłym UPDATE (bez nowej zgody)');
select lives_ok($$ update public.coach_links set permissions = '{plan_read}' where invited_email = 'b@test.pl' $$,
  'sportowiec zawęża zakres aktywnego połączenia');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.linked_meals where user_id = current_setting('tests.b')::uuid), 0, 'po zawężeniu C nie widzi diety B');
select throws_ok($$ update public.coach_links set permissions = '{plan_read,plan_write}' where invited_email = 'b@test.pl' $$,
  '42501', null, 'trener nie zmieni zakresu aktywnego połączenia');
select set_config('tests.pendingToX', (select token from public.invite_athlete('pend@test.pl', '{plan_read,wellness_read}',
  'TRN-WARUNKI-002@0.1', repeat('a', 64))), true);
select throws_ok($$ update public.coach_links set permissions = '{plan_read}' where invited_email = 'pend@test.pl' $$,
  '42501', null, 'trener nie zmieni zakresu oczekującego zaproszenia (nawet zawężając)');
select tests.authenticate_as('a@test.pl');
select set_config('tests.pendingA', (select token from public.invite_coach('pend-coach@test.pl', '{activities,wellness_read}',
  'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64))), true);
select throws_ok($$ update public.coach_links set permissions = '{activities,wellness_read,nutrition_read}' where invited_email = 'pend-coach@test.pl' $$,
  '42501', null, 'sportowiec nie poszerzy oczekującego zaproszenia');
select lives_ok($$ update public.coach_links set permissions = '{activities}' where invited_email = 'pend-coach@test.pl' $$,
  'sportowiec zawęża oczekujące zaproszenie');
select tests.clear_authentication();
select throws_ok($$ insert into public.coach_links (coach_id, athlete_id, direction, invited_email, status, permissions)
  values ((select id from auth.users where email = 'c@test.pl'), (select id from auth.users where email = 'a@test.pl'),
          'coach_invites_athlete', 'q@test.pl', 'pending', '{plan_read}') $$,
  '23514', null, 'oczekujące zaproszenie od trenera nie ma jeszcze sportowca (ograniczenie tabeli)');

-- 11b. Trwały limit: 20 nowych zaproszeń na dobę na zapraszającego (oprócz 10 oczekujących).
select tests.create_user('cap@test.pl');
select tests.authenticate_as('cap@test.pl');
select lives_ok($$ select public.invite_athlete('q' || g || '@test.pl', '{plan_read}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) from generate_series(1, 10) g $$,
  'trener tworzy 10 zaproszeń');
update public.coach_links set status = 'revoked' where coach_id = auth.uid();
select lives_ok($$ select public.invite_athlete('r' || g || '@test.pl', '{plan_read}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) from generate_series(1, 10) g $$,
  'po cofnięciu tworzy kolejne 10 (20 w dobie)');
update public.coach_links set status = 'revoked' where coach_id = auth.uid() and status = 'pending';
select throws_ok($$ select public.invite_athlete('s1@test.pl', '{plan_read}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) $$, '54000', null,
  'dwudzieste pierwsze zaproszenie w dobie odrzucone, choć nic nie czeka');
select throws_ok($$ select public.invite_coach('s2@test.pl', '{activities}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$, '54000', null,
  'limit dobowy liczy oba kierunki (sportowiec → trener też)');
select tests.clear_authentication();
alter table public.coach_links disable trigger coach_links_immutable;
update public.coach_links set created_at = now() - interval '25 hours' where coach_id = tests.user_id('cap@test.pl');
alter table public.coach_links enable trigger coach_links_immutable;
select tests.authenticate_as('cap@test.pl');
select lives_ok($$ select public.invite_athlete('s3@test.pl', '{plan_read}', 'TRN-WARUNKI-002@0.1', repeat('a', 64)) $$,
  'po dobie limit się odnawia');
select throws_ok($$ select public.invite_coach(repeat('x', 250) || '@t.pl', '{activities}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$,
  '22023', null, 'adres dłuższy niż 254 znaki odrzucony');

-- 12. Cofnięcie przez sportowca B działa od razu.
select tests.authenticate_as('b@test.pl');
select lives_ok($$ update public.coach_links set status = 'revoked' where invited_email = 'b@test.pl' $$, 'B cofa dostęp trenera');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.linked_meals where user_id = current_setting('tests.b')::uuid), 0, 'po cofnięciu C nie widzi diety B');

select * from finish();
rollback;
