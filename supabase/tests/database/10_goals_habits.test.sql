-- Cele i nawyki: tylko właściciel (drugi użytkownik i trener — także z aktywnym zaproszeniem — nic nie widzą),
-- anon bez dostępu, zapis tylko po potwierdzeniu wieku, twardy limit tempa w bazie.
begin;
select plan(20);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('b@test.pl');
select tests.grant_consents('b@test.pl');
select tests.create_user('c@test.pl');
select tests.grant_consents('c@test.pl');
select tests.create_user('young@test.pl', null);

create function pg_temp.seed_goals(p_label text) returns void language plpgsql as $$
declare
  v_race uuid; v_habit uuid;
begin
  insert into public.races (name, race_date, distance_m) values (p_label || ' race', '2026-12-06', 10000) returning id into v_race;
  insert into public.goals (kind, direction, start_value, target_value, rate_pct_per_week)
    values ('weight', 'lose', 80, 75, 0.5);
  insert into public.goals (kind, target_value) values ('steps', 8000);
  insert into public.goals (kind, target_value, race_id) values ('race_time', 2400, v_race);
  insert into public.habits (name, kind, target) values (p_label || ' kroki', 'steps', 8000) returning id into v_habit;
  insert into public.habit_logs (habit_id, day) values (v_habit, '2026-11-02');
  insert into public.wellness_days (day, mood, energy) values ('2026-11-02', 4, 3);
end;
$$;
grant execute on function pg_temp.seed_goals(text) to authenticated;

select tests.authenticate_as('a@test.pl');
select lives_ok($$ select pg_temp.seed_goals('A') $$, 'A zapisuje cele, nawyki i nastrój');
select tests.authenticate_as('b@test.pl');
select lives_ok($$ select pg_temp.seed_goals('B') $$, 'B zapisuje cele, nawyki i nastrój');

-- Każdy widzi tylko swoje.
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.goals), 3, 'A: tylko swoje cele');
select is((select count(*)::int from public.habits), 1, 'A: tylko swoje nawyki');
select is((select count(*)::int from public.habit_logs), 1, 'A: tylko swoje odhaczenia');
select is((select mood::int from public.wellness_days), 4, 'A: nastrój zapisany w wellness_days');
select is_empty($$ update public.goals set target_value = 50 where user_id <> auth.uid() returning id $$, 'A nie zmieni celu B');
select is_empty($$ delete from public.habits where user_id <> auth.uid() returning id $$, 'A nie usunie nawyku B');
select throws_ok(
  format('insert into public.goals (user_id, kind, target_value) values (%L, %L, 8000)', tests.user_id('b@test.pl'), 'steps'),
  '42501', null, 'A nie wstawi celu jako B'
);
select tests.clear_authentication();
select set_config('tests.b_habit', (select id::text from public.habits where name = 'B kroki'), true);
select tests.authenticate_as('a@test.pl');
select throws_ok(
  format('insert into public.habit_logs (habit_id, day) values (%L, current_date)', current_setting('tests.b_habit')),
  '23503', null, 'A nie odhaczy nawyku B (klucz obcy z user_id)'
);

-- Trener: bez zaproszenia nic; z aktywnym zaproszeniem (pełne uprawnienia) nadal bez celów i nawyków.
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.goals), 0, 'trener bez zaproszenia: cele niewidoczne');
select set_config('tests.token', tests.invite_coach('a@test.pl', 'c@test.pl'), true);
select lives_ok(format('select tests.accept_invite(%L, %L)', 'c@test.pl', current_setting('tests.token')), 'trener przyjmuje zaproszenie');
select is((select count(*)::int from public.goals), 0, 'trener z zaproszeniem: cele niewidoczne');
select is((select count(*)::int from public.habits), 0, 'trener z zaproszeniem: nawyki niewidoczne');
select is((select count(*)::int from public.habit_logs), 0, 'trener z zaproszeniem: odhaczenia niewidoczne');

-- Anon nie ma dostępu.
select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from public.goals $$, '42501', null, 'anon nie czyta celów');

-- Bez potwierdzonego wieku nie da się zapisać.
select tests.authenticate_as('young@test.pl');
select throws_ok($$ insert into public.goals (kind, target_value) values ('sleep', 8) $$, '42501', null, 'bez wieku 16+ brak zapisu celu');

-- Twarde reguły w bazie.
select tests.authenticate_as('a@test.pl');
select throws_ok(
  $$ insert into public.goals (kind, direction, start_value, target_value, rate_pct_per_week, status) values ('weight', 'lose', 80, 70, 1.5, 'archived') $$,
  '23514', null, 'tempo > 1% masy/tydz. odrzucone przez bazę'
);
select throws_ok(
  $$ insert into public.goals (kind, target_value) values ('steps', 10000) $$,
  '23505', null, 'tylko jeden aktywny cel danego rodzaju'
);
select throws_ok(
  $$ insert into public.wellness_days (day, mood) values ('2026-11-03', 6) $$,
  '23514', null, 'nastrój tylko w skali 1–5'
);

select * from finish();
rollback;
