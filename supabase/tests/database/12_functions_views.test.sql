-- Funkcje i widoki (audyt bezpieczeństwa 2026-11-03): security definer z pustym search_path, RPC tylko dla
-- zalogowanych i tylko dla siebie, widoki public_* z zamkniętą listą kolumn (bez danych zdrowotnych i Stravy).
begin;
select plan(27);

-- 1. Funkcje: search_path i uprawnienia.
select is_empty($$
  select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and not coalesce(p.proconfig @> array['search_path=""'], false)
$$, 'każda funkcja w public i private ma search_path = '''' (bez przejęcia przez obcy schemat)');

select set_eq($$
  select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
$$, array['record_consent', 'record_document_acceptance', 'delete_my_account',
          'create_strength_coach_invite', 'accept_strength_coach_invite',
          'invite_coach', 'invite_athlete', 'accept_invite_as_coach', 'accept_invite_as_athlete',
          'coach_invite_details', 'coach_invite_preview', 'allow_coach_zones_write', 'withdraw_coach_zones_write'],
  'zalogowany wywoła przez API tylko 13 znanych funkcji RPC (ogólne zaproszenia trenera zamknięte; otwarte ścieżki ze zgodą i warunkami)');

select set_eq($$
  select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef
$$, array['create_coach_invite', 'accept_coach_invite', 'record_consent', 'record_document_acceptance', 'delete_my_account',
          'handle_new_user', 'age_verified', 'coach_can', 'is_linked_with', 'purge_expired_strava_cache',
          'check_comment_parent', 'idea_votable', 'has_consent', 'strength_has_logs',
          'create_strength_coach_invite', 'accept_strength_coach_invite',
          'invite_coach', 'invite_athlete', 'accept_invite_as_coach', 'accept_invite_as_athlete',
          'coach_invite_details', 'coach_invite_preview', 'coach_invite_email_matches',
          'allow_coach_zones_write', 'withdraw_coach_zones_write'],
  'lista funkcji security definer jest znana (nowa = przegląd + test)');

select ok(
  not has_function_privilege('authenticated', 'private.purge_expired_strava_cache()', 'execute')
  and not has_function_privilege('anon', 'private.purge_expired_strava_cache()', 'execute'),
  'sprzątanie cache Stravy tylko dla serwera'
);

select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');
select tests.create_user('c@test.pl');
select tests.create_user('oauth@test.pl', null);

-- 2. RPC: anon nic, konto bez wieku nie zaprasza ani nie przyjmuje, każdy zapisuje tylko za siebie.
select tests.authenticate_as_anon();
select throws_ok($$ select public.create_coach_invite('c@test.pl') $$, '42501', null, 'anon nie tworzy zaproszeń');
select throws_ok($$ select public.accept_coach_invite('x') $$, '42501', null, 'anon nie przyjmuje zaproszeń');
select throws_ok($$ select public.record_document_acceptance('terms', 'v1', repeat('a', 64)) $$, '42501', null,
  'anon nie zapisuje akceptacji');

select tests.authenticate_as('a@test.pl');
select throws_ok($$ select public.create_coach_invite('c@test.pl') $$, '42501', null,
  'zalogowany nie tworzy zaproszeń (moduł trenera zamknięty)');
select throws_ok($$ select public.accept_coach_invite('x') $$, '42501', null,
  'zalogowany nie przyjmuje zaproszeń (moduł trenera zamknięty)');

-- Logika RPC (wywołanie przez serwer z JWT użytkownika) — na czas otwarcia modułu trenera.
select throws_ok($$ select tests.invite_coach('oauth@test.pl', 'c@test.pl') $$, '42501', null,
  'konto bez potwierdzonego wieku nie zaprasza trenera');
select throws_ok($$ select tests.invite_coach('a@test.pl', 'A@Test.pl') $$, '22023', null, 'nie da się zaprosić samego siebie');
select set_config('tests.token', tests.invite_coach('a@test.pl', 'oauth@test.pl'), true);
select throws_ok(format('select tests.accept_invite(%L, %L)', 'oauth@test.pl', current_setting('tests.token')), '42501', null,
  'konto bez potwierdzonego wieku nie przyjmie zaproszenia');

select set_config('tests.expired', tests.invite_coach('a@test.pl', 'c@test.pl'), true);
select tests.clear_authentication();
update public.coach_links set expires_at = now() - interval '1 minute' where invited_email = 'c@test.pl';
select tests.authenticate_as('c@test.pl');
select throws_ok(format('select tests.accept_invite(%L, %L)', 'c@test.pl', current_setting('tests.expired')), '22023', null,
  'wygasłe zaproszenie nie działa');
select is((select count(*)::int from public.coach_links), 0, 'po nieudanej próbie trener nadal nie widzi zaproszenia');

select tests.authenticate_as('b@test.pl');
select lives_ok($$ select public.record_consent('health_data', true, 'v1', repeat('a', 64), 'web') $$, 'B zapisuje swoją zgodę');
select tests.clear_authentication();
select is(
  (select array_agg(distinct user_id) from public.consents), array[tests.user_id('b@test.pl')],
  'zgoda zapisana wyłącznie na konto wywołującego'
);
select tests.authenticate_as('b@test.pl');
select throws_ok($$ delete from public.consents $$, '42501', null, 'właściciel nie usunie swojej zgody (append-only)');
select throws_ok($$ delete from public.legal_events $$, '42501', null, 'właściciel nie usunie swojej akceptacji (append-only)');

-- 3. Widoki publiczne: zamknięta lista kolumn — nowa kolumna (np. tętno, waga, źródło) = czerwony test.
select columns_are('public', 'public_profiles', array['id', 'username', 'display_name', 'bio', 'avatar_path', 'level'],
  'public_profiles: tylko pola profilu publicznego');
select columns_are('public', 'public_races', array['id', 'user_id', 'name', 'race_date', 'distance_m', 'status', 'location'],
  'public_races: bez celu, prognozy, planu tempa i notatek');
select columns_are('public', 'public_race_results',
  array['id', 'user_id', 'race_id', 'race_name', 'race_date', 'distance_m', 'official_time_s', 'place_overall',
        'place_category', 'category'],
  'public_race_results: bez splitów (mogą pochodzić ze Stravy) i wniosków');
select columns_are('public', 'public_shoes', array['id', 'user_id', 'brand', 'model', 'role', 'status', 'distance_m'],
  'public_shoes: bez notatek i dat');
select columns_are('public', 'public_post_comments',
  array['id', 'post_id', 'parent_id', 'author_id', 'author_display_name', 'body', 'edited_at', 'created_at'],
  'public_post_comments: bez statusu moderacji');

select is_empty($$
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'v'
    and not coalesce(c.reloptions @> array['security_barrier=true'], false)
$$, 'każdy widok public ma security_barrier');

-- Rekord oznaczony jako publiczny przy prywatnym profilu nie wychodzi na zewnątrz.
select tests.authenticate_as('a@test.pl');
insert into public.races (name, race_date, distance_m, is_public) values ('A race', '2026-12-06', 10000, true);
insert into public.race_results (race_id, official_time_s, is_public) select id, 2400, true from public.races;
insert into public.shoes (brand, model, is_public) values ('Brand', 'A shoe', true);
select tests.authenticate_as_anon();
select is(
  (select count(*)::int from public.public_races) + (select count(*)::int from public.public_race_results)
  + (select count(*)::int from public.public_shoes),
  0, 'profil prywatny: starty, wyniki i buty oznaczone jako publiczne nadal niewidoczne'
);

-- Profil publiczny, ale rekord nieoznaczony: niewidoczny.
select tests.authenticate_as('a@test.pl');
update public.profiles set is_public = true where id = auth.uid();
update public.races set is_public = false;
update public.race_results set is_public = false;
update public.shoes set is_public = false;
select tests.authenticate_as_anon();
select is(
  (select count(*)::int from public.public_races) + (select count(*)::int from public.public_race_results)
  + (select count(*)::int from public.public_shoes),
  0, 'profil publiczny: nieoznaczone starty, wyniki i buty niewidoczne'
);
select is((select count(*)::int from public.public_profiles), 1, 'profil publiczny widoczny w public_profiles');

select * from finish();
rollback;
