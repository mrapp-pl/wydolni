-- Trening siłowy (#2006): sportowiec A, obcy użytkownik B, trener z zaproszeniem (strength_read + strength_write),
-- trener tylko z strength_read, trener bez zaproszenia, z nieprzyjętym zaproszeniem i odwołany, anon.
-- Trener układa plan i odpisuje na zapis, ale nie zmienia zapisu sportowca; sportowiec nie zmienia odpowiedzi trenera.
begin;
select plan(56);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('b@test.pl');
select tests.grant_consents('b@test.pl');
select tests.create_user('c@test.pl');
select tests.grant_consents('c@test.pl');
select tests.create_user('r@test.pl');
select tests.grant_consents('r@test.pl');
select tests.create_user('n@test.pl');
select tests.grant_consents('n@test.pl');
select tests.create_user('p@test.pl');
select tests.grant_consents('p@test.pl');
select tests.create_user('x@test.pl');
select tests.grant_consents('x@test.pl');
select tests.create_user('young@test.pl', null);

-- A zapisuje komplet danych modułu.
select tests.authenticate_as('a@test.pl');
select set_config('tests.a', auth.uid()::text, true);
insert into public.strength_programs (title, weeks) values ('A program', 4);
insert into public.strength_sessions (program_id, week, label)
  select id, 1, 'A' from public.strength_programs where title = 'A program';
insert into public.strength_prescriptions (session_id, exercise, reps_text, sets, rir, tempo, rest_text, load_text)
  select id, 'hip thrust', '8+8', 3, 'rir2', '2011', '(30s)150s', '30kg' from public.strength_sessions;
insert into public.strength_prescriptions (session_id, exercise, position)
  select id, 'pallof press', 1 from public.strength_sessions;
insert into public.strength_exercise_logs (prescription_id, athlete_note)
  select id, 'lekko w lewym biodrze' from public.strength_prescriptions where exercise = 'hip thrust';
insert into public.strength_set_logs (exercise_log_id, set_no, side, reps_done, load_kg, rir, done)
  select id, 1, 'left', 8, 30, 2, true from public.strength_exercise_logs;
insert into public.strength_library (name, video_url, group_name, catalog_key)
  values ('SL RDL', 'https://youtu.be/a', 'Tył uda', 'single-leg-rdl');
select is((select author_id from public.strength_programs), auth.uid(), 'autor samodzielnego programu = sportowiec');
select throws_ok($$ insert into public.strength_library (name, video_url) values ('x', 'http://youtu.be/x') $$,
  '23514', null, 'biblioteka: film tylko przez https');
select throws_ok($$ insert into public.strength_library (name) values ('   ') $$,
  '23514', null, 'biblioteka: nazwa nie może być pusta');
select throws_ok(format($f$ insert into public.strength_library (owner_id, name) values (%L, 'cudze') $f$,
  tests.user_id('b@test.pl')), '42501', null, 'biblioteka: nie dopiszesz do cudzej');
select is((select count(*)::int from public.strength_set_logs), 1, 'A widzi własną serię');

-- Zaproszenia: c (read + write), r (tylko read), p (nieprzyjęte), x (odwołane); n bez zaproszenia.
select tests.accept_invite('c@test.pl', tests.invite_coach('a@test.pl', 'c@test.pl', '{strength_read,strength_write,plan_read}'));
select tests.accept_invite('r@test.pl', tests.invite_coach('a@test.pl', 'r@test.pl', '{strength_read}'));
select tests.invite_coach('a@test.pl', 'p@test.pl', '{strength_read,strength_write}');
select tests.accept_invite('x@test.pl', tests.invite_coach('a@test.pl', 'x@test.pl', '{strength_read,strength_write}'));
update public.coach_links set status = 'revoked' where invited_email = 'x@test.pl';

-- 1. Sportowiec nie zmienia odpowiedzi trenera i nie podszyje się pod autora.
select throws_ok($$ insert into public.strength_exercise_logs (prescription_id, coach_reply)
  select id, 'sam sobie odpisuję' from public.strength_prescriptions where exercise = 'pallof press' $$,
  '42501', null, 'sportowiec nie wpisze coach_reply przy zapisie');
select throws_ok($$ update public.strength_exercise_logs set coach_reply = 'x' $$,
  '42501', null, 'sportowiec nie zmieni coach_reply');
select throws_ok($$ update public.strength_programs set author_id = tests.user_id('c@test.pl') $$,
  '42501', null, 'autor programu jest niezmienny');
select lives_ok($$ update public.profiles set modules = '{strength,running}' where id = auth.uid() $$,
  'sportowiec wybiera moduły');
select throws_ok($$ update public.profiles set modules = '{strength,hacker}' where id = auth.uid() $$,
  '23514', null, 'nieznany moduł odrzucony');
select throws_ok($$ insert into public.strength_prescriptions (session_id, exercise, video_url)
  select id, 'x', 'javascript:alert(1)' from public.strength_sessions $$,
  '23514', null, 'link do filmu tylko https');
select throws_ok($$ insert into public.strength_set_logs (exercise_log_id, set_no, side, done)
  select id, 1, 'left', true from public.strength_exercise_logs $$,
  '23505', null, 'jedna seria (numer + strona) tylko raz');

-- 2. Obcy użytkownik B: nic nie widzi, nic nie zmieni, nie wskaże cudzego rodzica.
select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from public.strength_programs) + (select count(*)::int from public.strength_sessions)
  + (select count(*)::int from public.strength_prescriptions) + (select count(*)::int from public.strength_exercise_logs)
  + (select count(*)::int from public.strength_set_logs), 0, 'obcy: nie widzi niczego z modułu');
select is_empty($$ update public.strength_programs set title = 'x' returning id $$, 'obcy: nie zmieni programu');
select is_empty($$ delete from public.strength_prescriptions returning id $$, 'obcy: nie usunie ćwiczenia');
select throws_ok(
  format('insert into public.strength_programs (athlete_id, title) values (%L, %L)', current_setting('tests.a'), 'x'),
  '42501', null, 'obcy: nie dopisze programu cudzemu sportowcowi');
insert into public.strength_programs (title) values ('B program');
select is((select count(*)::int from public.strength_programs), 1, 'obcy widzi tylko swój program');

-- 3. Trener bez zaproszenia, z nieprzyjętym i odwołanym: jak obcy.
select tests.authenticate_as('n@test.pl');
select is((select count(*)::int from public.strength_programs), 0, 'bez zaproszenia: programy niewidoczne');
select is((select count(*)::int from public.strength_exercise_logs), 0, 'bez zaproszenia: zapisy niewidoczne');
select throws_ok(
  format('insert into public.strength_programs (athlete_id, title) values (%L, %L)', current_setting('tests.a'), 'x'),
  '42501', null, 'bez zaproszenia: nie ułoży programu');
select tests.authenticate_as('p@test.pl');
select is((select count(*)::int from public.strength_programs) + (select count(*)::int from public.strength_exercise_logs), 0,
  'nieprzyjęte zaproszenie: nic nie widzi');
select throws_ok(
  format('insert into public.strength_programs (athlete_id, title) values (%L, %L)', current_setting('tests.a'), 'x'),
  '42501', null, 'nieprzyjęte zaproszenie: nie ułoży programu');
select tests.authenticate_as('x@test.pl');
select is((select count(*)::int from public.strength_programs) + (select count(*)::int from public.strength_exercise_logs), 0,
  'odwołany trener: nic nie widzi');
select throws_ok(
  format('insert into public.strength_programs (athlete_id, title) values (%L, %L)', current_setting('tests.a'), 'x'),
  '42501', null, 'odwołany trener: nie ułoży programu');

-- 4. Trener z strength_read + strength_write.
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.strength_programs), 1, 'trener widzi program sportowca (nie B)');
select is((select count(*)::int from public.strength_prescriptions), 2, 'trener widzi ćwiczenia');
select is((select count(*)::int from public.strength_exercise_logs), 1, 'trener widzi zapis ćwiczenia');
select is((select count(*)::int from public.strength_set_logs), 1, 'trener widzi serie');
select is((select count(*)::int from public.strength_library), 0, 'trener nie widzi biblioteki ćwiczeń sportowca');
with u as (update public.strength_library set name = 'zmienione' returning 1)
select is((select count(*)::int from u), 0, 'trener nie zmieni biblioteki sportowca');
select lives_ok(format($f$ insert into public.strength_programs (athlete_id, title) values (%L, 'Program trenera') $f$,
  current_setting('tests.a')), 'trener układa program sportowcowi');
select is((select author_id from public.strength_programs where title = 'Program trenera'), auth.uid(),
  'autor programu trenera = trener (nie do podrobienia)');
select lives_ok(format($f$ insert into public.strength_sessions (athlete_id, program_id, week, label)
  select %L, id, 1, 'B' from public.strength_programs where title = 'Program trenera' $f$, current_setting('tests.a')),
  'trener dodaje sesję');
select lives_ok($$ update public.strength_prescriptions set coach_comment = 'więcej pauzy' where exercise = 'hip thrust' $$,
  'trener edytuje ćwiczenie');
select lives_ok($$ update public.strength_exercise_logs set coach_reply = 'ok, uważaj na biodro' $$, 'trener odpisuje na zapis');
select throws_ok($$ update public.strength_exercise_logs set athlete_note = 'podmienione' $$,
  '42501', null, 'trener nie zmieni notatki sportowca');
select throws_ok($$ update public.strength_exercise_logs set status = 'skipped', coach_reply = 'x' $$,
  '42501', null, 'trener nie zmieni statusu zapisu razem z odpowiedzią');
select is_empty($$ update public.strength_set_logs set load_kg = 99 returning id $$, 'trener nie zmieni serii sportowca');
select throws_ok(
  format($f$ insert into public.strength_set_logs (athlete_id, exercise_log_id, set_no, done)
    select %L, id, 2, true from public.strength_exercise_logs $f$, current_setting('tests.a')),
  '42501', null, 'trener nie dopisze serii za sportowca');
select throws_ok(
  format($f$ insert into public.strength_exercise_logs (athlete_id, prescription_id)
    select %L, id from public.strength_prescriptions where exercise = 'pallof press' $f$, current_setting('tests.a')),
  '42501', null, 'trener nie dopisze zapisu za sportowca');
select is_empty($$ delete from public.strength_prescriptions where exercise = 'hip thrust' returning id $$,
  'trener nie usunie ćwiczenia, które ma zapis sportowca');
select is_empty($$ delete from public.strength_programs where title = 'A program' returning id $$,
  'trener nie usunie programu z zapisami sportowca');
with d as (delete from public.strength_prescriptions where exercise = 'pallof press' returning id)
select is((select count(*)::int from d), 1, 'trener usuwa ćwiczenie bez zapisu');

-- 5. Trener tylko z strength_read: czyta i odpisuje, nie układa planu.
select tests.authenticate_as('r@test.pl');
select is((select count(*)::int from public.strength_programs), 2, 'trener read widzi programy');
select is((select count(*)::int from public.strength_exercise_logs), 1, 'trener read widzi zapis');
select lives_ok($$ update public.strength_exercise_logs set coach_reply = 'dobra robota' $$, 'trener read odpisuje');
select throws_ok(
  format('insert into public.strength_programs (athlete_id, title) values (%L, %L)', current_setting('tests.a'), 'x'),
  '42501', null, 'trener read nie ułoży programu');
select is_empty($$ update public.strength_prescriptions set sets = 5 returning id $$, 'trener read nie zmieni ćwiczenia');
select is_empty($$ delete from public.strength_programs returning id $$, 'trener read nie usunie programu');

-- 6. Sportowiec widzi odpowiedź, może usunąć własny plan z zapisami; anon nic.
select tests.authenticate_as('a@test.pl');
select is((select coach_reply from public.strength_exercise_logs), 'dobra robota', 'sportowiec widzi odpowiedź trenera');
select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from public.strength_programs $$, '42501', null, 'anon nie ma dostępu do programów');
select throws_ok($$ select count(*) from public.strength_library $$, '42501', null, 'anon nie ma dostępu do biblioteki');
-- Trener usuwa konto: program, który ułożył sportowcowi, zostaje (bez autora), dane sportowca nie znikają.
select tests.clear_authentication();
delete from auth.users where email = 'c@test.pl';
select is((select count(*)::int from public.strength_programs where title = 'Program trenera' and author_id is null), 1,
  'usunięcie konta trenera nie kasuje programu sportowca');
select tests.authenticate_as('a@test.pl');
with d as (delete from public.strength_programs where title = 'A program' returning id)
select is((select count(*)::int from d), 1, 'sportowiec usuwa własny program z zapisami');
select is((select count(*)::int from public.strength_set_logs), 0, 'usunięcie programu kasuje serie (kaskada)');
select is((select count(*)::int from public.strength_library), 1, 'biblioteka zostaje po usunięciu programu');

select * from finish();
rollback;
