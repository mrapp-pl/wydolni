-- Asystent AI i karty podopiecznych (etap „tylko właściciel”): zapisuje wyłącznie administrator, każdy widzi tylko
-- swoje, trener z zaproszeniem i anon nie widzą nic, licznika zużycia AI nie da się wyzerować ani cofnąć.
begin;
select plan(27);

select tests.create_user('owner@test.pl');
select tests.make_admin('owner@test.pl');
select tests.create_user('admin2@test.pl');
select tests.make_admin('admin2@test.pl');
select tests.create_user('user@test.pl');
select tests.create_user('coach@test.pl');

create function pg_temp.seed_assistant(p_label text) returns void language plpgsql as $$
declare
  v_athlete uuid; v_session uuid;
begin
  insert into public.coach_athletes (name, birth_year, hrmax, notes, ai_consent_on)
    values (p_label || ' Anna', 1990, 186, '10 km 48:30', '2026-11-12') returning id into v_athlete;
  insert into public.ai_sessions (athlete_id, title) values (v_athlete, p_label || ' analiza') returning id into v_session;
  insert into public.ai_messages (session_id, role, content, attachments) values (v_session, 'user', 'Tydzień 1', 2);
  insert into public.ai_messages (session_id, role, content) values (v_session, 'assistant', 'Odpowiedź');
  insert into public.ai_sessions (title) values (p_label || ' moje dane');
  insert into public.ai_settings (instructions) values (p_label || ' instrukcje');
  insert into public.ai_usage (request_key) values (gen_random_uuid());
end;
$$;
grant execute on function pg_temp.seed_assistant(text) to authenticated;

-- Zwykły użytkownik: nic nie zapisze (fail-closed, otwarcie dla innych to osobna decyzja).
select tests.authenticate_as('user@test.pl');
select throws_ok($$ insert into public.coach_athletes (name) values ('X') $$, '42501', null, 'zwykły użytkownik nie zakłada karty podopiecznego');
select throws_ok($$ insert into public.ai_sessions (title) values ('X') $$, '42501', null, 'zwykły użytkownik nie zakłada rozmowy z AI');
select throws_ok($$ insert into public.ai_settings (instructions) values ('X') $$, '42501', null, 'zwykły użytkownik nie zapisuje instrukcji asystenta');
select throws_ok($$ insert into public.ai_usage (request_key) values (gen_random_uuid()) $$, '42501', null, 'zwykły użytkownik nie rezerwuje zużycia AI');

-- Dwóch administratorów: każdy zapisuje i widzi tylko swoje.
select tests.authenticate_as('owner@test.pl');
select lives_ok($$ select pg_temp.seed_assistant('A') $$, 'właściciel zapisuje kartę, rozmowy, instrukcje i rezerwację');
select tests.authenticate_as('admin2@test.pl');
select lives_ok($$ select pg_temp.seed_assistant('B') $$, 'drugi administrator zapisuje swoje');

select tests.authenticate_as('owner@test.pl');
select is((select count(*)::int from public.coach_athletes), 1, 'właściciel: tylko swoje karty');
select is((select count(*)::int from public.ai_sessions), 2, 'właściciel: tylko swoje rozmowy');
select is((select count(*)::int from public.ai_messages), 2, 'właściciel: tylko swoje wiadomości');
select is((select count(*)::int from public.ai_settings), 1, 'właściciel: tylko swoje instrukcje');
select is((select count(*)::int from public.ai_usage), 1, 'właściciel: tylko swoje zużycie');
select is_empty($$ update public.coach_athletes set notes = 'x' where user_id <> auth.uid() returning id $$, 'właściciel nie zmieni cudzej karty');
select is_empty($$ delete from public.ai_messages where user_id <> auth.uid() returning id $$, 'właściciel nie usunie cudzych wiadomości');
select throws_ok(
  format('insert into public.coach_athletes (user_id, name) values (%L, %L)', tests.user_id('admin2@test.pl'), 'X'),
  '42501', null, 'administrator nie założy karty jako ktoś inny'
);
select tests.clear_authentication();
select set_config('tests.b_athlete', (select id::text from public.coach_athletes where name = 'B Anna'), true);
select set_config('tests.b_session', (select id::text from public.ai_sessions where title = 'B analiza'), true);
select tests.authenticate_as('owner@test.pl');
select throws_ok(
  format('insert into public.ai_sessions (athlete_id, title) values (%L, %L)', current_setting('tests.b_athlete'), 'X'),
  '23503', null, 'rozmowa nie podepnie się pod cudzą kartę (klucz obcy z user_id)'
);
select throws_ok(
  format('insert into public.ai_messages (session_id, role, content) values (%L, %L, %L)', current_setting('tests.b_session'), 'user', 'X'),
  '23503', null, 'wiadomość nie trafi do cudzej rozmowy (klucz obcy z user_id)'
);

-- Licznik zużycia: rozliczenie tylko raz, bez cofania i bez usuwania.
select lives_ok($$
  update public.ai_usage set status = 'completed', model = 'claude-opus-5-5', input_tokens = 1200, output_tokens = 300
  where user_id = auth.uid()
$$, 'właściciel rozlicza własną rezerwację');
select is((select input_tokens from public.ai_usage), 1200, 'tokeny zapisane po rozliczeniu');
select is_empty($$ update public.ai_usage set input_tokens = 0 where user_id = auth.uid() returning id $$, 'rozliczonego wiersza nie da się poprawić');
select throws_ok($$ delete from public.ai_usage $$, '42501', null, 'zużycia AI nie da się usunąć');
select throws_ok($$ insert into public.ai_usage (request_key, status) values (gen_random_uuid(), 'completed') $$,
  '42501', null, 'nowy wiersz zużycia musi być rezerwacją');
select throws_ok($$
  insert into public.ai_usage (request_key) select request_key from public.ai_usage limit 1
$$, '23505', null, 'to samo żądanie nie zostanie zarezerwowane dwa razy');

-- Usunięcie karty usuwa jej rozmowy i wiadomości (dane podopiecznego znikają w całości).
select lives_ok($$ delete from public.coach_athletes where user_id = auth.uid() $$, 'właściciel usuwa kartę podopiecznego');
select is((select count(*)::int from public.ai_sessions), 1, 'po usunięciu karty zostaje tylko rozmowa o własnych danych');
select is((select count(*)::int from public.ai_messages), 0, 'wiadomości sesji podopiecznego usunięte razem z kartą');

-- Trener z aktywnym zaproszeniem od administratora nadal nie widzi jego kart ani rozmów.
select tests.clear_authentication();
select set_config('tests.token', tests.invite_coach('admin2@test.pl', 'coach@test.pl'), true);
select tests.accept_invite('coach@test.pl', current_setting('tests.token'));
select tests.authenticate_as('coach@test.pl');
select is(
  (select count(*)::int from public.coach_athletes) + (select count(*)::int from public.ai_sessions)
    + (select count(*)::int from public.ai_messages) + (select count(*)::int from public.ai_settings)
    + (select count(*)::int from public.ai_usage),
  0, 'trener z zaproszeniem: karty, rozmowy, instrukcje i zużycie niewidoczne'
);

-- Anon nie ma dostępu.
select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from public.coach_athletes $$, '42501', null, 'anon nie czyta kart podopiecznych');

select * from finish();
rollback;
