-- Własny profil i dzień planu od trenera (20261222130100, 20261222130150). Dane wymyślone.
begin;
select plan(14);
select tests.create_user('a@test.pl');
select tests.create_user('c@test.pl');
select tests.create_user('n@test.pl');
select tests.accept_invite('c@test.pl', tests.invite_coach('a@test.pl', 'c@test.pl', '{plan_read,plan_write,races_read}'));

select tests.authenticate_as('a@test.pl');
select set_config('tests.a', auth.uid()::text, true);
insert into public.races (name, race_date, distance_m) values ('Bieg', '2027-04-04', 10000);
select set_config('tests.race', (select id::text from public.races), true);
select is((select array_agg(id)::text from public.profiles), '{' || current_setting('tests.a') || '}', 'sportowiec czyta tylko własny profil');
select lives_ok(format($f$ insert into public.plan_days (day, title, status, race_id) values ('2027-04-04', 'start', 'planned', %L) $f$, current_setting('tests.race')),
  'sportowiec dopisuje własny dzień startu');
select lives_ok($$ insert into public.plan_days (day, title, status) values ('2026-12-20', 'zrobione', 'done') $$, 'sportowiec dopisuje własny wykonany dzień');

select tests.authenticate_as('c@test.pl');
select is((select array_agg(id)::text from public.profiles), '{' || auth.uid()::text || '}', 'trener czyta tylko własny profil');
select is((select count(*)::int from public.linked_profiles where id = current_setting('tests.a')::uuid), 1, 'imię sportowca z linked_profiles');
select lives_ok(format($f$ insert into public.plan_days (user_id, day, title) values (%L, '2026-12-28', 'Spokojnie') $f$, current_setting('tests.a')),
  'trener dopisuje zaplanowany dzień');
select lives_ok(format($f$ insert into public.plan_days (user_id, day, title) values (%L, '2026-12-29', 'x'), (%L, '2026-12-30', 'y') $f$, current_setting('tests.a'), current_setting('tests.a')),
  'trener dopisuje kilka dni naraz (kopia tygodnia)');
select throws_ok(format($f$ insert into public.plan_days (user_id, day, title, status) values (%L, '2026-12-28', 'x', 'done') $f$, current_setting('tests.a')),
  '42501', null, 'trener nie dopisze wykonanego dnia');
select throws_ok(format($f$ insert into public.plan_days (user_id, day, title, status) values (%L, '2026-12-28', 'x', 'skipped') $f$, current_setting('tests.a')),
  '42501', null, 'trener nie dopisze pominiętego dnia');
select throws_ok(format($f$ insert into public.plan_days (user_id, day, title, race_id) values (%L, '2027-04-04', 'x', %L) $f$, current_setting('tests.a'), current_setting('tests.race')),
  '42501', null, 'trener nie dopisze dnia startu');

select tests.authenticate_as('n@test.pl');
select is((select array_agg(id)::text from public.profiles), '{' || auth.uid()::text || '}', 'obcy czyta tylko własny profil');
select throws_ok(format($f$ insert into public.plan_days (user_id, day, title) values (%L, '2026-12-28', 'x') $f$, current_setting('tests.a')),
  '42501', null, 'obcy nie dopisze dnia planu');

select tests.authenticate_as('a@test.pl');
update public.coach_links set status = 'revoked';
select tests.authenticate_as('c@test.pl');
select throws_ok(format($f$ insert into public.plan_days (user_id, day, title) values (%L, '2026-12-31', 'x') $f$, current_setting('tests.a')),
  '42501', null, 'po cofnięciu dostępu trener nie dopisze dnia');
select is((select count(*)::int from public.linked_profiles), 0, 'po cofnięciu dostępu brak imienia');
select * from finish();
rollback;
