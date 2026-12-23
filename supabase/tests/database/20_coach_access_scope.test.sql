-- Zakres dostępu połączonych kont (20261222130000). Dane wymyślone.
begin;
select plan(23);
select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('c@test.pl');
select tests.create_user('s@test.pl');
select tests.create_user('n@test.pl');

select tests.authenticate_as('a@test.pl');
select set_config('tests.a', auth.uid()::text, true);
update public.profiles set display_name = 'Biegacz A', height_cm = 180, start_goal = 'lose_weight', bio = 'opis', level = 'B' where id = auth.uid();
insert into public.activities (source, started_at, local_date, distance_m, title)
  values ('gpx', '2026-12-20 07:00+01', '2026-12-20', 10000, 'run');
select set_config('tests.act', (select id::text from public.activities), true);
insert into public.plan_days (day, title, athlete_note, status) values
  ('2026-12-20', 'done', null, 'done'), ('2026-12-21', 'note', 'notatka', 'planned'), ('2026-12-22', 'free', null, 'planned');
select set_config('tests.tok', (select token from public.invite_coach('c@test.pl', '{activities,plan_read,plan_write}',
  'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64))), true);
select set_config('tests.tok2', (select token from public.invite_coach('s@test.pl', '{strength_read}',
  'ZGODA-TRENER-PELNA@0.1-beta', repeat('a', 64))), true);

select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.linked_profiles), 0, 'przed przyjęciem: brak profilu sportowca');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.tok'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)), 'trener przyjmuje');
select is((select row(display_name, level::text)::text from public.linked_profiles), '("Biegacz A",B)', 'trener z planem: imię i poziom');
select columns_are('public', 'linked_profiles', array['id', 'display_name', 'level'], 'linked_profiles: zamknięta lista kolumn');
select throws_ok($$ update public.linked_profiles set display_name = 'x' $$, '42501', null, 'linked_profiles tylko do odczytu');
select throws_ok($$ update public.plan_days set title = 'x' where title = 'done' $$, '42501', null, 'trener nie zmienia wykonanego dnia');
select throws_ok($$ update public.plan_days set status = 'done' where title = 'free' $$, '42501', null, 'trener nie ustawia statusu');
select lives_ok($$ update public.plan_days set coach_note = 'brawo' where title = 'done' $$, 'trener dopisuje notatkę do wykonanego dnia');
select lives_ok($$ update public.plan_days set description = 'opis' where title = 'free' $$, 'trener zmienia zaplanowany dzień');
delete from public.plan_days;
select is((select count(*)::int from public.plan_days), 2, 'trener usuwa tylko wolny zaplanowany dzień');
select lives_ok(format('insert into public.comments (activity_id, body) values (%L, %L)', current_setting('tests.act'), 'pierwszy'), 'trener komentuje');
select lives_ok(format('insert into public.comments (activity_id, body) values (%L, %L)', current_setting('tests.act'), 'drugi'), 'trener komentuje drugi raz');
update public.comments set body = 'poprawiony' where body = 'pierwszy';
select is((select count(*)::int from public.comments where body = 'poprawiony'), 1, 'trener z dostępem poprawia swój wpis');

select tests.authenticate_as('s@test.pl');
select lives_ok(format('select public.accept_invite_as_coach(%L, %L, %L)', current_setting('tests.tok2'), 'TRN-WARUNKI-002@0.1', repeat('a', 64)), 'trener siłowy przyjmuje');
select is((select row(display_name, level::text)::text from public.linked_profiles), '("Biegacz A",)', 'trener bez planu: samo imię');
select tests.authenticate_as('n@test.pl');
select is((select count(*)::int from public.linked_profiles), 0, 'obcy: nic');
select tests.authenticate_as_anon();
select throws_ok($$ select * from public.linked_profiles $$, '42501', null, 'anon nie czyta linked_profiles');

select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.linked_profiles), 2, 'sportowiec widzi imiona swoich trenerów');
delete from public.comments where body = 'drugi';
select is((select count(*)::int from public.comments), 1, 'właściciel aktywności usuwa cudzy wpis pod nią');
update public.comments set body = 'nie moje';
select is((select body from public.comments), 'poprawiony', 'ale nie zmienia cudzego tekstu');
update public.coach_links set status = 'revoked' where permissions @> '{activities}';

select tests.authenticate_as('c@test.pl');
update public.comments set body = 'po cofnięciu';
select is((select body from public.comments), 'poprawiony', 'po cofnięciu dostępu wpisu nie da się zmienić');
select is((select count(*)::int from public.linked_profiles), 0, 'po cofnięciu dostępu brak profilu');
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.plan_days), 2, 'wykonany dzień i dzień z notatką zostały');
select * from finish();
rollback;
