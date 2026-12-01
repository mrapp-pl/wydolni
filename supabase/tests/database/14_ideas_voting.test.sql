-- Głosowanie nad pomysłami (#74): autor widzi swoje, publicznie tylko zaakceptowane bez autora, jeden głos na pomysł,
-- limit 3 zgłoszeń/dobę, status zmienia tylko administrator, anon nie zapisuje niczego.
begin;
select plan(19);

select tests.create_user('admin@test.pl');
select tests.make_admin('admin@test.pl');
select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');

-- A zgłasza pomysł; próba nadania sobie statusu i cudzego autorstwa nie działa.
select tests.authenticate_as('a@test.pl');
select lives_ok($$ insert into public.ideas (title, body, status) values ('Mapa tras', 'Opis', 'approved') $$,
  'zalogowany zgłasza pomysł');
select is((select status from public.ideas where title = 'Mapa tras'), 'pending', 'nowy pomysł zawsze czeka na akceptację');
select throws_ok(
  format('insert into public.ideas (author_id, title) values (%L, %L)', tests.user_id('b@test.pl'), 'Podszyty'),
  '42501', null, 'nie da się zgłosić pomysłu jako ktoś inny');
select throws_ok($$ update public.ideas set status = 'approved' where title = 'Mapa tras' $$,
  '42501', null, 'autor nie akceptuje własnego pomysłu');
select throws_ok($$ insert into public.ideas (title) values ('ab') $$, '23514', null, 'za krótki tytuł odrzucony');

-- Limit: trzy na dobę.
select lives_ok($$ insert into public.ideas (title) values ('Drugi pomysł'), ('Trzeci pomysł') $$, 'drugi i trzeci mieszczą się w limicie');
select throws_ok($$ insert into public.ideas (title) values ('Czwarty pomysł') $$, 'P0001', null, 'czwarty w ciągu doby odrzucony');

-- B nie widzi cudzych pomysłów w tabeli, a niezaakceptowanych także nie w widoku publicznym.
select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from public.ideas), 0, 'inny użytkownik nie widzi cudzych pomysłów');
select is((select count(*)::int from public.public_ideas), 0, 'oczekujący pomysł nie jest publiczny');
select is_empty($$ update public.ideas set title = 'Włamanie' returning id $$, 'inny użytkownik nie edytuje cudzego pomysłu');

-- Admin akceptuje jeden pomysł.
select tests.authenticate_as('admin@test.pl');
select lives_ok($$ update public.ideas set status = 'approved', moderation_note = 'ok' where title = 'Mapa tras' $$, 'admin akceptuje pomysł');
select tests.clear_authentication();
select set_config('tests.idea', (select id::text from public.ideas where title = 'Mapa tras'), true);
select set_config('tests.pending', (select id::text from public.ideas where title = 'Drugi pomysł'), true);

-- Głosowanie: tylko na zaakceptowane, jeden głos, wycofanie, cudze głosy niewidoczne.
select tests.authenticate_as('b@test.pl');
select lives_ok(format('insert into public.idea_votes (idea_id) values (%L)', current_setting('tests.idea')), 'B głosuje na zaakceptowany pomysł');
select throws_ok(format('insert into public.idea_votes (idea_id) values (%L)', current_setting('tests.idea')),
  '23505', null, 'drugi głos na ten sam pomysł odrzucony');
select throws_ok(format('insert into public.idea_votes (idea_id) values (%L)', current_setting('tests.pending')),
  '42501', null, 'nie głosuje się na pomysł niezaakceptowany');
select throws_ok(
  format('insert into public.idea_votes (idea_id, user_id) values (%L, %L)', current_setting('tests.idea'), tests.user_id('a@test.pl')),
  '42501', null, 'nie da się oddać głosu za kogoś innego');

select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.idea_votes), 0, 'cudze głosy są niewidoczne');
select is((select vote_count from public.public_ideas where title = 'Mapa tras'), 1, 'widok publiczny liczy głosy');

-- Anon: widzi widok, nic nie zapisze, tabel nie czyta.
select tests.authenticate_as_anon();
select is((select count(*)::int from public.public_ideas), 1, 'anon widzi zaakceptowany pomysł');
select throws_ok($$ select * from public.ideas $$, '42501', null, 'anon nie czyta tabeli pomysłów (i tym samym autora)');

select * from finish();
rollback;
