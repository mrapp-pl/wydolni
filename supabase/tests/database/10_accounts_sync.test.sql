-- Konta i synchronizacja (F2-1): onboarding w profilu, tabele żywienia tylko dla właściciela, strumień w wierszu,
-- katalog z core, usunięcie konta z aplikacji.
begin;
select plan(28);

select tests.create_user('a@test.pl');
select tests.grant_consents('a@test.pl');
select tests.create_user('b@test.pl');
select tests.grant_consents('b@test.pl');
select tests.create_user('c@test.pl');
select tests.grant_consents('c@test.pl');
select tests.create_user('oauth@test.pl', null);

-- Trener c z pełnym zakresem (także wellness_read) u biegacza a — nadal nie widzi żywienia.
select tests.clear_authentication();
insert into public.coach_links (athlete_id, coach_id, invited_email, status, permissions, accepted_at)
values (tests.user_id('a@test.pl'), tests.user_id('c@test.pl'), 'c@test.pl', 'active',
        '{activities,plan_read,plan_write,zones_read,zones_write,races_read,wellness_read}', now());

-- 1. Onboarding: typ użytkownika i cel w profilu.
select tests.authenticate_as('a@test.pl');
select lives_ok(
  $$ update public.profiles set user_type = 'both', start_goal = 'race' where id = auth.uid() $$,
  'właściciel zapisuje typ użytkownika i cel'
);
select is((select user_type::text from public.profiles where id = auth.uid()), 'both', 'typ użytkownika zapisany');
select throws_ok(
  $$ update public.profiles set user_type = 'coach' where id = auth.uid() $$,
  '22P02', null, 'nieznany typ użytkownika odrzucony'
);

-- 2. nutrition_settings / nutrition_days: właściciel tak, inni i trener nie.
select lives_ok(
  $$ insert into public.nutrition_settings (sex, birth_year, height_cm, weight_kg, deficit_per_day)
     values ('female', 1990, 168, 61.5, 300) $$,
  'właściciel zapisuje ustawienia żywienia'
);
select throws_ok(
  $$ insert into public.nutrition_settings (sex, birth_year, height_cm) values ('female', 1990, 168) $$,
  '23505', null, 'jeden wiersz ustawień na użytkownika'
);
select lives_ok(
  $$ insert into public.nutrition_days (day, kind, run_km) values ('2026-11-03', 'quality', 12.5) $$,
  'właściciel zapisuje ustawienia dnia'
);
select throws_ok(
  $$ insert into public.nutrition_days (day, kind) values ('2026-11-03', 'rest') $$,
  '23505', null, 'jeden wpis dnia na użytkownika'
);
select throws_ok(
  format('insert into public.nutrition_days (user_id, day) values (%L, %L)', tests.user_id('b@test.pl'), '2026-11-04'),
  '42501', null, 'nie da się zapisać dnia na cudze konto'
);
select throws_ok(
  $$ update public.nutrition_settings set user_id = gen_random_uuid() $$,
  '42501', null, 'właściciel wiersza jest niezmienny'
);

select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from public.nutrition_settings) + (select count(*)::int from public.nutrition_days), 0,
  'inny użytkownik nie widzi cudzego żywienia');
select is_empty($$ update public.nutrition_days set run_km = 1 returning id $$, 'inny użytkownik nie zmieni cudzego dnia');
select is_empty($$ delete from public.nutrition_settings returning id $$, 'inny użytkownik nie usunie cudzych ustawień');

select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.nutrition_settings) + (select count(*)::int from public.nutrition_days), 0,
  'trener (nawet z wellness_read) nie widzi żywienia');

select tests.authenticate_as('oauth@test.pl');
select throws_ok(
  $$ insert into public.nutrition_days (day) values ('2026-11-03') $$,
  '42501', null, 'bez potwierdzonego wieku nie da się zapisać żywienia'
);

select tests.authenticate_as_anon();
select throws_ok($$ select 1 from public.nutrition_settings $$, '42501', null, 'anon nie czyta ustawień żywienia');

-- 3. Strumień aktywności w wierszu.
select tests.authenticate_as('a@test.pl');
insert into public.activities (source, started_at, local_date, distance_m) values ('gpx', '2026-11-03 07:00+01', '2026-11-03', 8000);
select lives_ok(
  $$ insert into public.activity_streams (activity_id, format, source_format, storage_path, samples, step_s, route_endpoints,
                                          privacy_zone_pending)
     select a.id, 'json', 'gpx', auth.uid() || '/' || a.id || '/stream.json', '[{"t": 0, "hr": 120}]', 5,
            '{"start": [52.1, 21.0]}', true
     from public.activities a $$,
  'strumień zapisany w wierszu (bez pliku w Storage)'
);
select is((select jsonb_array_length(samples) from public.activity_streams), 1, 'właściciel czyta próbki');
select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from public.activity_streams), 0, 'inny użytkownik nie widzi strumienia');

-- 4. Katalog jednostek z core (id deterministyczne z kodu, publiczny odczyt).
select tests.authenticate_as_anon();
select is((select count(*)::int from public.catalog_units where is_published), 70, 'katalog: 70 opublikowanych jednostek');
select is(
  (select id::text from public.catalog_units where code = 'P4'), 'c47a1000-0000-4000-8000-000000005034',
  'id jednostki = catalogUnitId(kod)'
);
select tests.authenticate_as('a@test.pl');
select lives_ok(
  $$ insert into public.plan_days (day, catalog_unit_id, title) values ('2026-11-05', 'c47a1000-0000-4000-8000-000000005034', 'P4') $$,
  'plan zapisuje id jednostki z trybu lokalnego'
);

-- 5. Usunięcie konta z aplikacji.
select public.record_consent('health_data', true, '2026-11-02', repeat('a', 64), 'web');
select throws_ok($$ select public.delete_my_account('usun') $$, '22023', null, 'bez potwierdzenia „USUŃ” nic się nie dzieje');

select tests.authenticate_as_anon();
select throws_ok($$ select public.delete_my_account('USUŃ') $$, '42501', null, 'anon nie wywoła usunięcia konta');

select tests.authenticate_as('a@test.pl');
select lives_ok($$ select public.delete_my_account('USUŃ') $$, 'właściciel usuwa swoje konto');

select tests.clear_authentication();
select is(
  (select count(*)::int from public.profiles where id = tests.user_id('a@test.pl'))
  + (select count(*)::int from auth.users where email = 'a@test.pl'),
  0, 'konto i profil usunięte'
);
select is(
  (select count(*)::int from public.nutrition_settings) + (select count(*)::int from public.activities)
  + (select count(*)::int from public.plan_days) + (select count(*)::int from public.coach_links),
  0, 'dane użytkownika usunięte kaskadą'
);
select is(
  (select count(*)::int from public.consents where user_id is null and user_pseudonym like 'deleted:%'), 3, -- 2 z tests.grant_consents + 1 z record_consent
  'zgoda zostaje jako dowód z pseudonimem, bez user_id'
);
select is(
  (select count(*)::int from public.legal_events where event_type = 'account_deleted' and user_id is null), 1,
  'zdarzenie usunięcia konta zapisane bez danych osobowych'
);

select * from finish();
rollback;
