-- Dane ze Stravy (source = 'strava') widzi wyłącznie właściciel — nigdy trener, inni ani widoki publiczne.
begin;
select plan(16);

select tests.create_user('a@test.pl');
select tests.create_user('c@test.pl');
select tests.create_user('b@test.pl');

-- Trener z pełnym zakresem uprawnień.
select tests.accept_invite('c@test.pl', tests.invite_coach('a@test.pl', 'c@test.pl',
  '{activities,plan_read,plan_write,zones_read,zones_write,races_read,wellness_read}'));

-- Biegacz: but publiczny, aktywność z pliku i aktywność ze Stravy na tym bucie.
select tests.authenticate_as('a@test.pl');
update public.profiles set is_public = true where id = auth.uid();
insert into public.shoes (brand, model, is_public, initial_distance_m) values ('Brand', 'Public shoe', true, 1000);
insert into public.activities (source, started_at, local_date, distance_m, title, shoe_id)
  select 'fit', '2026-11-01 08:00+01', '2026-11-01', 10000, 'A fit run', id from public.shoes;

select throws_ok(
  $$ insert into public.activities (source, started_at, local_date, title, source_synced_at, source_expires_at)
     values ('strava', now(), current_date, 'fake', now(), now() + interval '1 day') $$,
  '42501', null, 'klient nie zapisze wiersza Stravy (robi to tylko serwer)'
);

-- Integracja (serwer, z pominięciem RLS) zapisuje cache Stravy: aktywność, plik i komentarz właściciela.
select tests.clear_authentication();
insert into public.activities (user_id, source, external_id, started_at, local_date, distance_m, title, shoe_id,
                               source_synced_at, source_expires_at)
  select tests.user_id('a@test.pl'), 'strava', '123', '2026-11-02 08:00+01', '2026-11-02', 20000, 'A strava run', s.id,
         now(), now() + interval '7 days'
  from public.shoes s;
insert into public.activity_streams (user_id, activity_id, format, storage_path)
  select a.user_id, a.id, 'json', a.user_id || '/' || a.id || '/streams.json' from public.activities a where a.source = 'strava';
insert into storage.objects (bucket_id, name)
  select 'activity-files', a.user_id || '/' || a.id || '/streams.json' from public.activities a where a.source = 'strava';
insert into public.comments (author_id, activity_id, body)
  select a.user_id, a.id, 'notatka do biegu ze Stravy' from public.activities a where a.source = 'strava';
select set_config('tests.strava_activity', (select id::text from public.activities where source = 'strava'), true);

select throws_ok(
  $$ insert into public.activities (user_id, source, started_at, local_date, source_synced_at, source_expires_at)
     values (tests.user_id('a@test.pl'), 'strava', now(), current_date, now(), now() + interval '8 days') $$,
  '23514', null, 'cache Stravy dłuższy niż 7 dni odrzucony'
);

-- Właściciel widzi swoje dane ze Stravy (tylko do odczytu).
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.activities where source = 'strava'), 1, 'właściciel widzi swoją aktywność ze Stravy');
select is_empty($$ update public.activities set title = 'x' where source = 'strava' returning id $$,
  'właściciel nie zmienia kopii Stravy (nie przedłuży cache)');
select throws_ok($$ update public.activities set source = 'strava' where source = 'fit' $$,
  '42501', null, 'źródła aktywności nie da się zmienić');

-- Trener: dane z pliku tak, Stravy nie.
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from public.activities where source = 'fit'), 1, 'trener widzi aktywność z pliku');
select is((select count(*)::int from public.activities where source = 'strava'), 0, 'trener NIE widzi aktywności ze Stravy');
select is((select count(*)::int from public.activity_streams), 0, 'trener NIE widzi strumieni ze Stravy');
select is((select count(*)::int from storage.objects), 0, 'trener NIE widzi plików ze Stravy w Storage');
select is((select count(*)::int from public.comments), 0, 'trener NIE widzi wątku pod aktywnością ze Stravy');
select throws_ok(
  format('insert into public.comments (activity_id, body) values (%L, %L)', current_setting('tests.strava_activity'), 'x'),
  '42501', null, 'trener nie skomentuje aktywności ze Stravy'
);

-- Inny biegacz i anonim.
select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from public.activities), 0, 'inny biegacz nie widzi aktywności (ani Stravy)');

-- Widok publiczny: przebieg buta liczony bez Stravy (1000 m startowe + 10 000 m z pliku).
select tests.authenticate_as_anon();
select is((select distance_m from public.public_shoes), 11000.0, 'publiczny przebieg buta bez danych Stravy');
select throws_ok($$ select 1 from public.activities $$, '42501', null, 'anon nie czyta aktywności');

-- Sprzątanie cache: wiersze po terminie znikają (z kaskadą na strumienie i komentarze).
select tests.clear_authentication();
update public.activities set source_synced_at = now() - interval '8 days', source_expires_at = now() - interval '1 day'
  where source = 'strava';
select is(private.purge_expired_strava_cache(), 1, 'purge usuwa wygasły cache Stravy');
select is((select count(*)::int from public.activity_streams), 0, 'strumienie Stravy usunięte razem z aktywnością');

select * from finish();
rollback;
