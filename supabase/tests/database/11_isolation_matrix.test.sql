-- Macierz izolacji (audyt bezpieczeństwa 2026-11-03): biegacz A zapisuje komplet danych we WSZYSTKICH tabelach
-- z danymi użytkownika, a potem każda inna rola sprawdza, ile wierszy A widzi i ile zmieni/usunie:
-- drugi użytkownik, trener z niezaakceptowanym zaproszeniem, trener odwołany, trener z samym plan_read,
-- trener z pełnym zakresem (łącznie z wellness_read). Nowa tabela bez wpisu tutaj = czerwony test.
begin;
select plan(22);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('b@test.pl');
select tests.grant_consents('b@test.pl');
select tests.create_user('pending@test.pl');
select tests.grant_consents('pending@test.pl');
select tests.create_user('revoked@test.pl');
select tests.grant_consents('revoked@test.pl');
select tests.create_user('planonly@test.pl');
select tests.grant_consents('planonly@test.pl');
select tests.create_user('full@test.pl');
select tests.grant_consents('full@test.pl');

-- Tabele z danymi użytkownika i kolumna właściciela (32) + tabele treści admina/publiczne (5) = 31.
create function pg_temp.user_tables() returns table (tbl text, owner_col text) language sql as $$
  values
    ('profiles', 'id'), ('coach_links', 'athlete_id'), ('shoes', 'user_id'), ('races', 'user_id'),
    ('plan_days', 'user_id'), ('activities', 'user_id'), ('activity_streams', 'user_id'), ('race_results', 'user_id'),
    ('athlete_zones', 'user_id'), ('wellness_days', 'user_id'), ('foods', 'owner_id'), ('recipes', 'user_id'),
    ('meals', 'user_id'), ('comments', 'author_id'), ('reports', 'reporter_id'), ('blocks', 'blocker_id'),
    ('consents', 'user_id'), ('legal_events', 'user_id'), ('nutrition_settings', 'user_id'),
    ('nutrition_days', 'user_id'), ('food_favorites', 'user_id'), ('meal_templates', 'user_id'),
    ('water_days', 'user_id'), ('goals', 'user_id'), ('habits', 'user_id'), ('habit_logs', 'user_id'),
    ('strength_programs', 'athlete_id'), ('strength_sessions', 'athlete_id'), ('strength_prescriptions', 'athlete_id'),
    ('strength_exercise_logs', 'athlete_id'), ('strength_set_logs', 'athlete_id'), ('strength_library', 'owner_id')
$$;

select is_empty($$
  select tablename::text from pg_tables where schemaname = 'public'
  except select tbl from pg_temp.user_tables()
  except select unnest(array['catalog_units', 'posts', 'post_sources', 'agent_runs', 'news_items'])
  -- Asystent i karty podopiecznych zapisuje tylko administrator (biegacz A z macierzy nie może ich wypełnić):
  -- izolację dwóch administratorów, trenera z zaproszeniem i anon sprawdza 13_assistant_coach.test.sql.
  except select unnest(array['coach_athletes', 'ai_sessions', 'ai_messages', 'ai_settings', 'ai_usage'])
  -- Pomysły i głosy (#74): zgłasza zalogowany, publicznie tylko zaakceptowane; izolację sprawdza 14_ideas_voting.test.sql.
  except select unnest(array['ideas', 'idea_votes'])
$$, 'macierz obejmuje każdą tabelę public (nowa tabela = dopisz ją do macierzy)');

-- Ile wierszy właściciela p_owner widzi bieżąca rola w każdej tabeli.
create function pg_temp.visible(p_owner uuid) returns table (tbl text, n int) language plpgsql as $$
declare
  r record;
begin
  for r in select * from pg_temp.user_tables() loop
    tbl := r.tbl;
    execute format('select count(*)::int from public.%I where %I = $1', r.tbl, r.owner_col) into n using p_owner;
    return next;
  end loop;
end;
$$;

-- Ile wierszy właściciela p_owner bieżąca rola zmieniłaby (UPDATE bez zmiany wartości) i usunęła.
-- Każda próba w podtransakcji wycofanej wyjątkiem, więc dane zostają. -1 = brak uprawnienia (42501).
create function pg_temp.writable(p_owner uuid) returns table (tbl text, op text, n int) language plpgsql as $$
declare
  r record;
  v_sql text;
begin
  for r in select * from pg_temp.user_tables() loop
    tbl := r.tbl;
    foreach op in array array['update', 'delete'] loop
      v_sql := case op
        when 'update' then format('with x as (update public.%1$I set %2$I = %2$I where %2$I = $1 returning 1) select count(*)::int from x', r.tbl, r.owner_col)
        else format('with x as (delete from public.%1$I where %2$I = $1 returning 1) select count(*)::int from x', r.tbl, r.owner_col)
      end;
      begin
        execute v_sql into n using p_owner;
        raise exception using errcode = 'P0001', message = 'probe rollback';
      exception
        when insufficient_privilege then n := -1;
        when raise_exception then null;
      end;
      return next;
    end loop;
  end loop;
end;
$$;

-- Komplet danych A (zapis przez RLS jako A).
create function pg_temp.seed_all() returns void language plpgsql as $$
declare
  v_shoe uuid; v_race uuid; v_plan uuid; v_activity uuid; v_food uuid; v_recipe uuid; v_habit uuid;
  v_program uuid; v_session uuid; v_prescription uuid; v_exlog uuid;
begin
  update public.profiles set height_cm = 170, start_goal = 'race' where id = auth.uid();
  insert into public.shoes (brand, model) values ('Brand', 'A shoe') returning id into v_shoe;
  insert into public.races (name, race_date, distance_m) values ('A race', '2026-12-06', 10000) returning id into v_race;
  insert into public.plan_days (day, title, race_id) values ('2026-11-03', 'A plan', v_race) returning id into v_plan;
  insert into public.activities (source, started_at, local_date, distance_m, title, plan_day_id, shoe_id, avg_hr)
    values ('fit', '2026-11-03 07:00+01', '2026-11-03', 10000, 'A run', v_plan, v_shoe, 150) returning id into v_activity;
  insert into public.activity_streams (activity_id, format, storage_path)
    values (v_activity, 'json', auth.uid() || '/' || v_activity || '/stream.json');
  insert into public.race_results (race_id, official_time_s) values (v_race, 2400);
  insert into public.athlete_zones (valid_from, source, hr_max, hr_rest) values ('2026-11-01', 'manual', 190, 45);
  insert into public.wellness_days (day, weight_kg, hrv_ms, resting_hr) values ('2026-11-03', 70, 60, 45);
  insert into public.foods (source, name, kcal_per_100g, owner_id) values ('user', 'A food', 100, auth.uid())
    returning id into v_food;
  insert into public.recipes (name) values ('A recipe') returning id into v_recipe;
  insert into public.meals (day, meal_type, name, food_id, recipe_id, grams)
    values ('2026-11-03', 'breakfast', 'A meal', v_food, v_recipe, 100);
  insert into public.comments (activity_id, body) values (v_activity, 'A: notatka do biegu');
  insert into public.reports (target_type, target_id, reason) values ('post', gen_random_uuid(), 'spam');
  insert into public.blocks (blocked_id) values (tests.user_id('b@test.pl'));
  perform public.record_consent('health_data', true, 'v1', repeat('a', 64), 'web');
  perform public.record_document_acceptance('terms', 'v1', repeat('b', 64));
  insert into public.nutrition_settings (sex, birth_year, height_cm, weight_kg) values ('female', 1990, 168, 61);
  insert into public.nutrition_days (day, kind) values ('2026-11-03', 'easy');
  insert into public.food_favorites (food_id) values (v_food);
  insert into public.meal_templates (name, items) values ('A szablon', '[]');
  insert into public.water_days (day, ml) values ('2026-11-03', 500);
  insert into public.goals (kind, direction, start_value, target_value) values ('weight', 'lose', 70, 65);
  insert into public.habits (name) values ('A nawyk') returning id into v_habit;
  insert into public.habit_logs (habit_id, day) values (v_habit, '2026-11-03');
  insert into public.strength_programs (title) values ('A program') returning id into v_program;
  insert into public.strength_sessions (program_id, week, label) values (v_program, 1, 'A') returning id into v_session;
  insert into public.strength_prescriptions (session_id, exercise, reps_text, sets) values (v_session, 'hip thrust', '8+8', 3)
    returning id into v_prescription;
  insert into public.strength_exercise_logs (prescription_id, athlete_note) values (v_prescription, 'A: notatka')
    returning id into v_exlog;
  insert into public.strength_set_logs (exercise_log_id, set_no, side, reps_done, load_kg, done) values (v_exlog, 1, 'left', 8, 30, true);
  insert into public.strength_library (name, video_url, group_name) values ('SL RDL', 'https://youtu.be/a', 'Tył uda');
end;
$$;

grant execute on all functions in schema pg_temp to authenticated;

select tests.authenticate_as('a@test.pl');
select lives_ok($$ select pg_temp.seed_all() $$, 'A zapisuje dane we wszystkich tabelach użytkownika');

-- Zaproszenia: pending (nieprzyjęte), revoked (przyjęte i odwołane), plan_read, pełny zakres.
-- (Zaproszenia przez serwer: RPC zamknięte dla klienta od 20261103180000; macierz zostaje na moduł trenera.)
select tests.invite_coach('a@test.pl', 'pending@test.pl');
select tests.accept_invite('revoked@test.pl', tests.invite_coach('a@test.pl', 'revoked@test.pl'));
select tests.accept_invite('planonly@test.pl', tests.invite_coach('a@test.pl', 'planonly@test.pl', '{plan_read}'));
select tests.accept_invite('full@test.pl', tests.invite_coach('a@test.pl', 'full@test.pl',
  '{activities,plan_read,plan_write,zones_read,zones_write,races_read,wellness_read}'));
update public.coach_links set status = 'revoked' where invited_email = 'revoked@test.pl';
select set_config('tests.a', auth.uid()::text, true);
select is_empty($$ select tbl from pg_temp.visible(auth.uid()) where n = 0 $$, 'A widzi własny wiersz w każdej tabeli');

-- 1. Drugi użytkownik: nic nie widzi, nic nie zmieni, nic nie usunie.
select tests.authenticate_as('b@test.pl');
select is_empty($$ select tbl from pg_temp.visible(current_setting('tests.a')::uuid) where n > 0 $$,
  'drugi użytkownik: żaden wiersz A niewidoczny (32 tabele)');
select is_empty($$ select tbl, op from pg_temp.writable(current_setting('tests.a')::uuid) where n > 0 $$,
  'drugi użytkownik: żadnego wiersza A nie zmieni ani nie usunie');

-- 2. Trener z zaproszeniem, którego nie przyjął: jak obcy.
select tests.authenticate_as('pending@test.pl');
select is_empty($$ select tbl from pg_temp.visible(current_setting('tests.a')::uuid) where n > 0 $$,
  'trener bez przyjętego zaproszenia: nic nie widzi');
select is_empty($$ select tbl, op from pg_temp.writable(current_setting('tests.a')::uuid) where n > 0 $$,
  'trener bez przyjętego zaproszenia: nic nie zmieni');
select throws_ok(
  format('insert into public.plan_days (user_id, day, title) values (%L, current_date, %L)', current_setting('tests.a'), 'x'),
  '42501', null, 'trener bez przyjętego zaproszenia nie dopisze planu'
);

-- 3. Trener odwołany: widzi tylko własny (odwołany) wiersz zaproszenia i nie przywróci go.
select tests.authenticate_as('revoked@test.pl');
select set_eq($$ select tbl from pg_temp.visible(current_setting('tests.a')::uuid) where n > 0 $$,
  array['coach_links'], 'trener odwołany: widzi tylko swoje odwołane zaproszenie');
select throws_ok($$ update public.coach_links set status = 'active' $$, '42501', null,
  'trener odwołany nie przywróci zaproszenia');
select throws_ok($$ update public.coach_links set permissions = '{activities}' $$, '42501', null,
  'trener odwołany nie zmieni uprawnień');

-- 4. Trener z samym plan_read: profil, zaproszenie i plan; zapis tylko odwołanie własnego zaproszenia.
select tests.authenticate_as('planonly@test.pl');
select set_eq($$ select tbl from pg_temp.visible(current_setting('tests.a')::uuid) where n > 0 $$,
  array['profiles', 'coach_links', 'plan_days'], 'trener plan_read: tylko profil, zaproszenie i plan');
select set_eq($$ select tbl || ':' || op from pg_temp.writable(current_setting('tests.a')::uuid) where n > 0 $$,
  array['coach_links:update'], 'trener plan_read: nie zmieni planu ani innych danych');
select throws_ok(
  format('insert into public.plan_days (user_id, day, title) values (%L, current_date, %L)', current_setting('tests.a'), 'x'),
  '42501', null, 'trener plan_read nie dopisze planu (to plan_write)'
);

-- 5. Trener z pełnym zakresem: widzi tylko dane treningowe i regenerację, nigdy żywienia, celów, butów ani dowodów.
select tests.authenticate_as('full@test.pl');
select set_eq($$ select tbl from pg_temp.visible(current_setting('tests.a')::uuid) where n > 0 $$,
  array['profiles', 'coach_links', 'plan_days', 'races', 'race_results', 'activities', 'activity_streams',
        'athlete_zones', 'wellness_days', 'comments'],
  'trener z pełnym zakresem: tylko trening, starty, strefy, regeneracja i wątek aktywności');
select set_eq($$ select tbl || ':' || op from pg_temp.writable(current_setting('tests.a')::uuid) where n > 0 $$,
  array['coach_links:update', 'plan_days:update', 'plan_days:delete'],
  'trener z pełnym zakresem: zmienia i usuwa tylko plan (oraz odwołuje swoje zaproszenie)');
select is((select count(*)::int from public.coach_links), 1, 'trener nie widzi zaproszeń innych trenerów biegacza');
select lives_ok(
  format('insert into public.athlete_zones (user_id, valid_from, source, hr_max) values (%L, current_date, %L, 188)',
         current_setting('tests.a'), 'field_test'),
  'trener z zones_write dodaje nową wersję stref'
);
select throws_ok(
  format('insert into public.activities (user_id, source, started_at, local_date) values (%L, %L, now(), current_date)',
         current_setting('tests.a'), 'manual'),
  '42501', null, 'trener nie dopisze aktywności za biegacza'
);
select throws_ok(
  format('insert into public.wellness_days (user_id, day, weight_kg) values (%L, %L, 60)', current_setting('tests.a'), '2026-11-04'),
  '42501', null, 'trener nie dopisze danych zdrowotnych za biegacza'
);
select throws_ok(
  format('insert into public.meals (user_id, day, meal_type, name) values (%L, current_date, %L, %L)',
         current_setting('tests.a'), 'snack', 'x'),
  '42501', null, 'trener nie dopisze posiłku za biegacza'
);
select throws_ok(
  format('insert into public.goals (user_id, kind, target_value) values (%L, %L, 10)', current_setting('tests.a'), 'sleep'),
  '42501', null, 'trener nie dopisze celu za biegacza'
);

select * from finish();
rollback;
