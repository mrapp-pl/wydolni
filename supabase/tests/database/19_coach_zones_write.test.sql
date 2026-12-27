-- Trener wpisuje wyniki badań i strefy (20261222120000 + 20261222120100, decyzja właściciela 22.12.2026).
-- A — sportowiec z istniejącym trenerem C (zakres sprzed zmiany), B — drugi sportowiec C, zaproszony przez trenera
-- z propozycją zones_write, D — trzeci sportowiec (inny trener R), N — trener bez zaproszenia, S — trener tylko siłowy A.
begin;
select plan(77);

select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');
select tests.create_user('d@test.pl');
select tests.create_user('c@test.pl');
select tests.create_user('r@test.pl');
select tests.create_user('n@test.pl');
select tests.create_user('s@test.pl');
select set_config('tests.a', tests.user_id('a@test.pl')::text, true);
select set_config('tests.b', tests.user_id('b@test.pl')::text, true);
select set_config('tests.c', tests.user_id('c@test.pl')::text, true);
select set_config('tests.d', tests.user_id('d@test.pl')::text, true);

-- Próba dodania wersji: sportowiec, data, HRmax (reszta domyślna, created_by = zalogowany).
create function pg_temp.add_zones(p_athlete text, p_day date, p_hr int)
returns void language sql as $$
  insert into public.athlete_zones (user_id, valid_from, source, hr_max, lthr, lt1_hr, lt2_hr)
  values (current_setting('tests.' || p_athlete)::uuid, p_day, 'lab_test', p_hr, 171, 152, 172);
$$;

select tests.authenticate_as('a@test.pl');
insert into public.races (name, race_date, distance_m) values ('Bieg testowy', '2026-10-04', 10000);
insert into public.race_results (race_id, official_time_s) select id, 2700 from public.races;
insert into public.athlete_zones (valid_from, source, hr_max, hr_rest, lt1_pace_s_per_km, threshold_power, pace_zones, race_result_id)
  values ('2026-10-05', 'race', 190, 48, 320, 260, '{"basis": {"kind": "10k", "timeSeconds": 2700}, "t10k": 270}',
          (select id from public.race_results));
select tests.authenticate_as('b@test.pl');
insert into public.athlete_zones (valid_from, source, hr_max) values ('2026-10-05', 'manual', 185);
select tests.authenticate_as('d@test.pl');
insert into public.athlete_zones (valid_from, source, hr_max) values ('2026-10-05', 'manual', 181);

-- 1. Stara wersja zgody dalej działa dla swojego zakresu i nigdy nie daje zones_write.
select tests.authenticate_as('a@test.pl');
select throws_ok($$ select public.invite_coach('c@test.pl', '{zones_read,zones_write}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)) $$,
  '22023', 'sharing consent does not cover zones_write', 'stara wersja zgody nie daje zones_write');
select throws_ok($$ select public.invite_coach('c@test.pl', '{zones_write}', 'ZGODA-TRENER-PELNA@0.2-beta', repeat('a', 64)) $$,
  '22023', 'invalid scope', 'zones_write bez podglądu stref odrzucone');
select throws_ok($$ select public.invite_coach('c@test.pl', '{zones_read,zones_write}', 'ZGODA-TRENER-STREFY@0.1-beta', repeat('a', 64)) $$,
  '22023', 'sharing consent not confirmed', 'zgoda z istniejącego połączenia nie zastąpi zgody zaproszenia');
select throws_ok($$ select public.invite_coach('c@test.pl', '{zones_read}', 'ZGODA-TRENER-PELNA@0.3', repeat('a', 64)) $$,
  '22023', 'sharing consent not confirmed', 'nieznana wersja zgody odrzucona');
select set_config('tests.toC', (select token from public.invite_coach('c@test.pl',
  '{activities,plan_read,plan_write,zones_read,races_read}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64))), true);
select set_config('tests.toS', (select token from public.invite_coach('s@test.pl',
  '{strength_read,strength_write}', 'ZGODA-TRENER-PELNA@0.2-beta', repeat('a', 64))), true);
select tests.authenticate_as('s@test.pl');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.toS'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  'nowa wersja zgody działa też bez zones_write');
select tests.authenticate_as('c@test.pl');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.toC'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  'stara wersja zgody dalej działa dla zakresu bez zones_write');

-- 2. Istniejąca para bez zones_write: trener widzi strefy, nic nie dopisze.
select is((select hr_max::int from public.athlete_zones), 190, 'C widzi strefy A (i tylko A)');
select throws_ok($$ select pg_temp.add_zones('a', '2026-12-01', 188) $$, '42501', null, 'bez zones_write trener nie doda wersji');
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', (select id from public.coach_links), 'ZGODA-TRENER-STREFY@0.1-beta', repeat('a', 64)),
  '22023', 'invalid link', 'trener nie włączy sobie zones_write');
select throws_ok($$ update public.coach_links set permissions = permissions || '{zones_write}'::public.coach_permission[] $$,
  '42501', null, 'trener nie dopisze sobie zones_write zwykłym UPDATE');
select tests.authenticate_as_anon();
select throws_ok($$ select public.allow_coach_zones_write(gen_random_uuid(), 'ZGODA-TRENER-STREFY@0.1-beta', repeat('a', 64)) $$, '42501', null,
  'anon nie włącza zones_write');
select throws_ok($$ select public.withdraw_coach_zones_write(gen_random_uuid()) $$, '42501', null, 'anon nie wyłącza zones_write');

-- 3. Włączenie przez sportowca na istniejącym połączeniu: tylko on, tylko z właściwą zgodą.
select tests.authenticate_as('a@test.pl');
select set_config('tests.linkC', (select id::text from public.coach_links where invited_email = 'c@test.pl'), true);
select set_config('tests.linkS', (select id::text from public.coach_links where invited_email = 's@test.pl'), true);
select throws_ok(format('update public.coach_links set permissions = permissions || ''{zones_write}''::public.coach_permission[] where id = %L', current_setting('tests.linkC')),
  '42501', null, 'sportowiec nie poszerzy zakresu bez zgody (zwykły UPDATE)');
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), '', repeat('a', 64)),
  '22023', 'zones consent not confirmed', 'bez wersji zgody nie włączy');
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), 'ZGODA-TRENER-STREFY@0.1-beta', 'x'),
  '22023', 'zones consent not confirmed', 'bez skrótu treści nie włączy');
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)),
  '22023', 'zones consent not confirmed', 'stara zgoda na współpracę nie włączy zones_write');
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), 'ZGODA-TRENER-PELNA@0.2-beta', repeat('a', 64)),
  '22023', 'zones consent not confirmed', 'zgoda z zaproszenia nie zastąpi osobnej zgody');
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkS'), 'ZGODA-TRENER-STREFY@0.1-beta', repeat('a', 64)),
  '22023', 'invalid scope', 'trener bez podglądu stref nie dostanie zapisu');
select tests.authenticate_as('b@test.pl');
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), 'ZGODA-TRENER-STREFY@0.1-beta', repeat('a', 64)),
  '22023', 'invalid link', 'inny sportowiec nie zmieni cudzego połączenia');
select tests.authenticate_as('a@test.pl');
select lives_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), 'ZGODA-TRENER-STREFY@0.1-beta', repeat('B', 64)),
  'A pozwala C wpisywać strefy');
select is((select permissions::text from public.coach_links where invited_email = 'c@test.pl'),
  '{activities,plan_read,plan_write,zones_read,zones_write,races_read}', 'doszło tylko zones_write, reszta bez zmian');
select is((select permissions::text from public.coach_links where invited_email = 's@test.pl'), '{strength_read,strength_write}',
  'zakres drugiego trenera bez zmian');
select is((select document_version || ' ' || document_hash || ' ' || (metadata ->> 'coach_link_id') || ' ' || (metadata -> 'added')::text
           from public.legal_events where document_version like 'ZGODA-TRENER-STREFY%'),
  'ZGODA-TRENER-STREFY@0.1-beta ' || repeat('b', 64) || ' ' || current_setting('tests.linkC') || ' ["zones_write"]',
  'osobna zgoda w legal_events: wersja, SHA-256, id połączenia, co doszło');
select lives_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), 'ZGODA-TRENER-STREFY@0.1-beta', repeat('b', 64)),
  'ponowne włączenie nic nie psuje');
select is((select count(*)::int from public.legal_events where document_version like 'ZGODA-TRENER-STREFY%'), 1, 'i nie dubluje zgody');

-- 4. Trener z zones_write dodaje wersję; wynik bazowy i pola spoza formularza zostają sportowca.
select tests.authenticate_as('c@test.pl');
select lives_ok($$ select pg_temp.add_zones('a', '2026-12-01', 188) $$, 'C dodaje wersję A');
select is((select (created_by = current_setting('tests.c')::uuid)::text || ' ' || hr_max || ' ' || lt2_hr || ' ' || hr_rest || ' '
             || lt1_pace_s_per_km || ' ' || threshold_power || ' ' || (pace_zones ->> 't10k') || ' ' || (race_result_id is not null)::text
           from public.athlete_zones where valid_from = '2026-12-01'),
  'true 188 172 48 320.00 260 270 true', 'autor = trener; wynik bazowy, T10K, tętno spoczynkowe i reszta z wersji A');
select lives_ok(format($f$ insert into public.athlete_zones (user_id, valid_from, source, lthr, hr_rest, threshold_power, lt1_pace_s_per_km, pace_zones, race_result_id)
  values (%L, '2026-12-02', 'manual', 170, 99, 999, 100, '{"t10k": 1}', gen_random_uuid()) $f$, current_setting('tests.a')),
  'pola spoza formularza od trenera są pomijane');
select is((select hr_rest || ' ' || threshold_power || ' ' || lt1_pace_s_per_km || ' ' || (pace_zones ->> 't10k')
           from public.athlete_zones where valid_from = '2026-12-02'), '48 260 320.00 270', 'trener nie zmieni wyniku bazowego ani temp');
select lives_ok($$ select pg_temp.add_zones('a', '2026-09-01', 187) $$, 'data badania sprzed pierwszej wersji A: trafia do historii');
select is((select coalesce(pace_zones::text, 'brak') || ' ' || coalesce(hr_rest::text, 'brak') from public.athlete_zones where valid_from = '2026-09-01'),
  'brak brak', 'wcześniejsza wersja nie dostaje późniejszych danych A');
select is((select count(*)::int from public.athlete_zones where user_id = current_setting('tests.a')::uuid), 4, 'historia: nic nie nadpisane');

-- 5. Czego trener nie wpisze: data, pusta wersja, za duży lub zły JSON, notatka, cudzy autor i cudze konto.
select throws_ok(format($f$ select pg_temp.add_zones('a', ((now() at time zone 'Europe/Warsaw')::date + 1), 188) $f$), '22023', 'invalid test date',
  'data z przyszłości odrzucona');
select lives_ok($$ select pg_temp.add_zones('a', (now() at time zone 'Europe/Warsaw')::date, 189) $$, 'dzisiejsza data przechodzi');
select throws_ok($$ select pg_temp.add_zones('a', '1999-12-31', 188) $$, '22023', 'invalid test date', 'absurdalnie dawna data odrzucona');
select throws_ok($$ select pg_temp.add_zones('a', '-infinity', 188) $$, '22023', 'invalid test date', 'data -infinity odrzucona');
select throws_ok(format('insert into public.athlete_zones (user_id, valid_from, source) values (%L, %L, %L)', current_setting('tests.a'), '2026-12-03', 'manual'),
  '22023', 'no test results', 'pusta wersja nie wyzeruje stref');
select throws_ok(format('insert into public.athlete_zones (user_id, valid_from, source, hr_zones) values (%L, %L, %L, %L)', current_setting('tests.a'), '2026-12-03', 'manual', 'null'),
  '22023', 'no test results', 'JSON null to też pusta wersja');
select throws_ok(format('insert into public.athlete_zones (user_id, valid_from, source, hr_zones) values (%L, %L, %L, %L)', current_setting('tests.a'), '2026-12-03', 'manual', '[1,2]'),
  '22023', 'invalid zones', 'hr_zones musi być obiektem');
select throws_ok(format('insert into public.athlete_zones (user_id, valid_from, source, hr_zones) values (%L, %L, %L, jsonb_build_object(%L, repeat(%L, 9000)))',
  current_setting('tests.a'), '2026-12-03', 'manual', 'x', 'y'), '22023', 'invalid zones', 'hr_zones ponad 8 KB odrzucone');
select throws_ok(format('insert into public.athlete_zones (user_id, valid_from, source, hr_max, note) values (%L, %L, %L, 188, %L)', current_setting('tests.a'), '2026-12-03', 'manual', 'x'),
  '22023', 'note not allowed', 'trener nie dopisze notatki, której sportowiec nie widzi');
select throws_ok(format('insert into public.athlete_zones (user_id, created_by, valid_from, source, hr_max) values (%L, %L, %L, %L, 188)',
  current_setting('tests.a'), current_setting('tests.a'), '2026-12-03', 'manual'), '42501', null, 'trener nie podszyje się pod sportowca (created_by)');
select throws_ok(format('insert into public.athlete_zones (user_id, created_by, valid_from, source, hr_max) values (%L, null, %L, %L, 188)',
  current_setting('tests.a'), '2026-12-03', 'manual'), '42501', null, 'wersja bez autora odrzucona');
select throws_ok($$ select pg_temp.add_zones('b', '2026-12-03', 188) $$, '42501', null, 'C nie doda stref B (jeszcze nie jego sportowiec)');
select throws_ok($$ select pg_temp.add_zones('d', '2026-12-03', 188) $$, '42501', null, 'C nie doda stref cudzego sportowca D');

-- 6. Trener nie zmienia ani nie usuwa żadnej wersji, także własnej.
select is_empty($$ update public.athlete_zones set hr_max = 150 returning id $$, 'trener nie zmieni wersji (ani swojej, ani A)');
select is_empty($$ delete from public.athlete_zones returning id $$, 'trener nie usunie wersji (ani swojej, ani A)');
select lives_ok(format('insert into public.athlete_zones (id, user_id, valid_from, source, hr_max) select id, user_id, date %L, source, 150 from public.athlete_zones where valid_from = %L on conflict (id) do update set hr_max = 150', '2026-11-15', '2026-10-05'),
  'upsert z cudzym id: serwer nadaje nowe id, więc to tylko nowa wersja');
select tests.authenticate_as('a@test.pl');
select is((select hr_max::int from public.athlete_zones where valid_from = '2026-10-05'), 190, 'wersja A nietknięta');
select throws_ok($$ update public.athlete_zones set created_by = auth.uid() where valid_from = '2026-12-01' $$, '42501', null, 'sportowiec nie przejmie autorstwa');
select throws_ok($$ update public.athlete_zones set created_by = null where valid_from = '2026-12-01' $$, '42501', null, 'ani go nie skasuje');
select throws_ok(format('insert into public.athlete_zones (created_by, valid_from, source, hr_max) values (%L, %L, %L, 188)', current_setting('tests.c'), '2026-12-03', 'manual'),
  '42501', null, 'sportowiec nie zapisze wersji jako trener');
select lives_ok($$ insert into public.athlete_zones (valid_from, source, hr_max, note) values ((now() at time zone 'Europe/Warsaw')::date + 30, 'manual', 191, 'moja') $$,
  'własnej wersji sportowca nowe ograniczenia nie dotyczą');
select isnt_empty($$ delete from public.athlete_zones where valid_from = '2026-12-02' returning id $$, 'sportowiec usuwa wersję dodaną przez trenera');

-- 7. Inni: trener bez zaproszenia, trener siłowy, trener innego sportowca.
select tests.authenticate_as('n@test.pl');
select throws_ok($$ select pg_temp.add_zones('a', '2026-12-03', 188) $$, '42501', null, 'trener bez zaproszenia nie doda stref');
select is((select count(*)::int from public.athlete_zones), 0, 'i żadnych nie widzi');
select tests.authenticate_as('s@test.pl');
select throws_ok($$ select pg_temp.add_zones('a', '2026-12-03', 188) $$, '42501', null, 'trener siłowy A nie doda stref');
select tests.authenticate_as('d@test.pl');
select set_config('tests.toR', (select token from public.invite_coach('r@test.pl', '{zones_read,zones_write}', 'ZGODA-TRENER-PELNA@0.2-beta', repeat('c', 64))), true);
select tests.authenticate_as('r@test.pl');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.toR'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)),
  'R przyjmuje zaproszenie D z zones_write (nowa wersja zgody)');
select lives_ok($$ select pg_temp.add_zones('d', '2026-12-01', 182) $$, 'R dodaje wersję D');
select throws_ok($$ select pg_temp.add_zones('a', '2026-12-01', 182) $$, '42501', null, 'R nie doda stref A');

-- 8. Trener zaprasza z propozycją zones_write: sportowiec decyduje, stara zgoda nie wystarczy, nic ponad propozycję.
select tests.authenticate_as('c@test.pl');
select set_config('tests.toB', (select token from public.invite_athlete('b@test.pl', '{plan_read,zones_read,zones_write}', 'TRN-WARUNKI-002@0.1', repeat('d', 64))), true);
select tests.authenticate_as('b@test.pl');
select throws_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB'), '{zones_read,zones_write}', 'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64)),
  '22023', 'sharing consent does not cover zones_write', 'przyjęcie zones_write ze starą zgodą odrzucone');
select throws_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB'), '{plan_read,plan_write,zones_read,zones_write}', 'ZGODA-TRENER-PELNA@0.2-beta', repeat('a', 64)),
  '22023', 'invalid scope', 'zakres szerszy niż propozycja odrzucony');
select lives_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB'), '{plan_read,zones_read}', 'ZGODA-TRENER-PELNA@0.2-beta', repeat('a', 64)),
  'B przyjmuje bez wpisywania stref, choć trener o nie prosił');
select tests.authenticate_as('c@test.pl');
select throws_ok($$ select pg_temp.add_zones('b', '2026-12-01', 188) $$, '42501', null, 'prośba trenera to nie zgoda: C nie doda stref B');
select set_config('tests.toB2', (select token from public.invite_athlete('b@test.pl', '{zones_read}', 'TRN-WARUNKI-002@0.1', repeat('d', 64))), true);
select tests.authenticate_as('b@test.pl');
select throws_ok(format('select public.accept_invite_as_athlete(%L, %L, %L, %L)', current_setting('tests.toB2'), '{zones_read,zones_write}', 'ZGODA-TRENER-PELNA@0.2-beta', repeat('a', 64)),
  '22023', 'invalid scope', 'zones_write, o które trener nie prosił, odrzucone');

-- 9. Wyłączenie i cofnięcie działają od razu; wersje dodane wcześniej zostają.
select tests.authenticate_as('c@test.pl');
select throws_ok(format('select public.withdraw_coach_zones_write(%L)', current_setting('tests.linkC')), '22023', 'invalid link', 'wyłącza tylko sportowiec');
select tests.authenticate_as('a@test.pl');
select lives_ok(format('select public.withdraw_coach_zones_write(%L)', current_setting('tests.linkC')), 'A wyłącza wpisywanie stref');
select is((select (metadata -> 'removed')::text || ' ' || (metadata ->> 'coach_link_id') from public.legal_events where event_type = 'coach_sharing_withdrawn'),
  '["zones_write"] ' || current_setting('tests.linkC'), 'wycofanie w legal_events');
select tests.authenticate_as('c@test.pl');
select throws_ok($$ select pg_temp.add_zones('a', '2026-12-03', 188) $$, '42501', null, 'po wyłączeniu C od razu nie doda wersji');
select is((select count(*)::int from public.athlete_zones where user_id = current_setting('tests.a')::uuid and created_by = auth.uid()), 4,
  'C dalej widzi strefy i swoje wcześniejsze wpisy (zones_read zostało)');
select tests.authenticate_as('a@test.pl');
select public.allow_coach_zones_write(current_setting('tests.linkC')::uuid, 'ZGODA-TRENER-STREFY@0.1-beta', repeat('b', 64));
update public.coach_links set permissions = array_remove(permissions, 'zones_read') where id = current_setting('tests.linkC')::uuid;
select tests.authenticate_as('c@test.pl');
select throws_ok($$ select pg_temp.add_zones('a', '2026-12-03', 188) $$, '42501', null, 'zones_write bez zones_read nie wystarcza');
select is((select count(*)::int from public.athlete_zones where user_id = current_setting('tests.a')::uuid), 0,
  'samo zones_write nie daje podglądu stref ani tętna progowego');
select tests.authenticate_as('a@test.pl');
update public.coach_links set status = 'revoked' where id = current_setting('tests.linkC')::uuid;
select throws_ok(format('select public.allow_coach_zones_write(%L, %L, %L)', current_setting('tests.linkC'), 'ZGODA-TRENER-STREFY@0.1-beta', repeat('b', 64)),
  '22023', 'invalid link', 'na cofniętym połączeniu nie da się włączyć');
select tests.authenticate_as('c@test.pl');
select throws_ok($$ select pg_temp.add_zones('a', '2026-12-03', 188) $$, '42501', null, 'po cofnięciu dostępu C nie doda wersji');
select is((select count(*)::int from public.athlete_zones where user_id = current_setting('tests.a')::uuid), 0, 'i nie widzi stref A');

-- 10. Trener usuwa konto: wersje zostają u sportowca, bez autora.
select lives_ok($$ select public.delete_my_account('USUŃ') $$, 'trener, który dodał strefy, usuwa swoje konto');
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.athlete_zones where created_by is null), 4, 'wersje od trenera zostają w historii A');

select * from finish();
rollback;
