-- Pomysły (20261202090000): autor nie zmienia id ani created_at, więc nie obejdzie limitu 3 zgłoszeń na 24 h
-- przez cofnięcie daty zgłoszenia. Edycja treści oczekującego pomysłu działa jak dotąd.
begin;
select plan(7);

select tests.create_user('a@test.pl');

select tests.authenticate_as('a@test.pl');
select lives_ok($$ insert into public.ideas (title) values ('Pierwszy pomysł'), ('Drugi pomysł'), ('Trzeci pomysł') $$,
  'A zgłasza trzy pomysły');
select tests.clear_authentication();
select set_config('tests.created', (select created_at::text from public.ideas where title = 'Pierwszy pomysł'), true);

select tests.authenticate_as('a@test.pl');
select throws_ok($$ update public.ideas set created_at = now() - interval '2 days' where title = 'Pierwszy pomysł' $$,
  '42501', null, 'autor nie cofa daty zgłoszenia');
select throws_ok($$ update public.ideas set id = gen_random_uuid() where title = 'Pierwszy pomysł' $$,
  '42501', null, 'autor nie zmienia id pomysłu');
select throws_ok($$ update public.ideas set author_id = null where title = 'Pierwszy pomysł' $$,
  '42501', null, 'autor nadal nie zmienia autorstwa');
select lives_ok($$ update public.ideas set title = 'Pierwszy pomysł v2' where title = 'Pierwszy pomysł' $$,
  'autor edytuje treść oczekującego pomysłu');
select is((select created_at::text from public.ideas where title = 'Pierwszy pomysł v2'), current_setting('tests.created'),
  'data zgłoszenia bez zmian');
select throws_ok($$ insert into public.ideas (title) values ('Czwarty pomysł') $$, 'P0001', null,
  'limit 3 na dobę nadal działa');

select * from finish();
rollback;
