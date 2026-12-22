-- Prywatny bucket activity-files: tylko właściciel folderu (+ trener z uprawnieniem activities, bez Stravy).
-- Od 20261103180000 pliki zapisuje tylko serwer (usunięcie konta nie kasuje jeszcze plików — PRAWA-USUN-002).
begin;
select plan(11);

select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');
select tests.create_user('c@test.pl');

select tests.authenticate_as('a@test.pl');
insert into public.activities (source, started_at, local_date, title) values ('fit', now(), current_date, 'A run');
select set_config('tests.a_path', auth.uid() || '/' || (select id from public.activities) || '/run.fit', true);

select throws_ok(
  format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'activity-files', current_setting('tests.a_path')),
  '42501', null, 'klient nie wgrywa plików nawet do swojego folderu'
);
select throws_ok(
  format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'activity-files',
         tests.user_id('b@test.pl') || '/x/run.fit'),
  '42501', null, 'nie da się wgrać pliku do cudzego folderu'
);

-- Serwer zapisuje pliki właściciela; właściciel je widzi i usuwa, ale nie podmienia.
select tests.clear_authentication();
insert into storage.objects (bucket_id, name) values ('activity-files', current_setting('tests.a_path'));
insert into storage.objects (bucket_id, name) values ('activity-files', current_setting('tests.a_path') || '.old');
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from storage.objects), 2, 'właściciel widzi swoje pliki');
select is_empty($$ update storage.objects set name = name || '.bak' returning id $$, 'właściciel nie podmienia pliku');
select isnt_empty(
  format('delete from storage.objects where name = %L returning id', current_setting('tests.a_path') || '.old'),
  'właściciel usuwa swój plik'
);

select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from storage.objects), 0, 'inny biegacz nie widzi pliku');
select is_empty($$ update storage.objects set name = name || '.bak' returning id $$, 'inny biegacz nie zmieni pliku');

select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from storage.objects), 0, 'trener bez zaproszenia nie widzi pliku');

select tests.accept_invite('c@test.pl', tests.invite_coach('a@test.pl', 'c@test.pl', '{plan_read}'));
select is((select count(*)::int from storage.objects), 0, 'trener bez uprawnienia activities nie widzi pliku');

-- Poszerzenie zakresu klient zrobić nie może (nowa zgoda) — tu zapisuje je serwer.
select tests.clear_authentication();
update public.coach_links set permissions = '{activities}' where athlete_id = tests.user_id('a@test.pl');
select tests.authenticate_as('c@test.pl');
select is((select count(*)::int from storage.objects), 1, 'trener z uprawnieniem activities widzi plik');

select tests.authenticate_as_anon();
select is((select count(*)::int from storage.objects), 0, 'anon nie widzi plików');

select * from finish();
rollback;
