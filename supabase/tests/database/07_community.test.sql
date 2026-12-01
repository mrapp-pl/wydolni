-- Komentarze, blokowanie i zgłoszenia (Apple 1.2, DSA).
begin;
select plan(17);

select tests.create_user('admin@test.pl');
select tests.make_admin('admin@test.pl');
select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');

select tests.authenticate_as('admin@test.pl');
insert into public.posts (slug, title, body_md, status, published_at, reviewed_by, reviewed_at)
  values ('wpis', 'Wpis', 'Treść', 'published', now() - interval '1 minute', auth.uid(), now());
insert into public.posts (slug, title, body_md) values ('szkic', 'Szkic', 'Treść');

select tests.authenticate_as('b@test.pl');
select lives_ok($$ insert into public.comments (post_id, body) select id, 'Komentarz B' from public.posts $$,
  'zalogowany komentuje opublikowany wpis');
select throws_ok($$ update public.comments set status = 'hidden' where body = 'Komentarz B' $$,
  '42501', null, 'autor nie zmienia statusu moderacji');

select tests.clear_authentication();
select set_config('tests.draft', (select id::text from public.posts where slug = 'szkic'), true);
select tests.authenticate_as('b@test.pl');
select throws_ok(format('insert into public.comments (post_id, body) values (%L, %L)', current_setting('tests.draft'), 'x'),
  '42501', null, 'nie da się komentować nieopublikowanego wpisu');

-- A widzi komentarz B w widoku publicznym, nie może go zmienić; po zablokowaniu B przestaje go widzieć.
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.public_post_comments), 1, 'komentarz widoczny publicznie');
select is((select count(*)::int from public.comments), 0, 'tabela bazowa nie pokazuje cudzych komentarzy');
select is_empty($$ update public.comments set body = 'hack' returning id $$, 'A nie edytuje komentarza B');
insert into public.blocks (blocked_id) values (tests.user_id('b@test.pl'));
select is((select count(*)::int from public.public_post_comments), 0, 'zablokowany autor znika z widoku blokującego');

-- Zgłoszenie: widzi zgłaszający i admin, nie zgłoszony.
select tests.clear_authentication();
select set_config('tests.comment', (select id::text from public.comments limit 1), true);
select tests.authenticate_as('a@test.pl');
select lives_ok(
  format('insert into public.reports (target_type, target_id, reason) values (%L, %L, %L)', 'comment', current_setting('tests.comment'), 'abuse'),
  'użytkownik zgłasza komentarz'
);

select throws_ok(
  format('insert into public.reports (target_type, target_id, reason, resolution_note, resolved_at) values (%L, %L, %L, %L, now())',
         'comment', current_setting('tests.comment'), 'abuse', 'załatwione'),
  '42501', null, 'zgłoszenie nie powstaje z gotowym rozstrzygnięciem'
);

-- Odpowiedź tylko w tym samym wątku: komentarz pod aktywnością A nie odpowiada na komentarz pod wpisem.
insert into public.activities (source, started_at, local_date, title) values ('manual', now(), current_date, 'A run');
select throws_ok(
  format('insert into public.comments (activity_id, parent_id, body) select id, %L, %L from public.activities',
         current_setting('tests.comment'), 'x'),
  '23514', null, 'odpowiedź nie trafia do innego wątku'
);
select lives_ok(
  format('insert into public.comments (post_id, parent_id, body) select id, %L, %L from public.posts where slug = %L',
         current_setting('tests.comment'), 'odpowiedź', 'wpis'),
  'odpowiedź w tym samym wątku działa'
);

select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from public.blocks), 0, 'zablokowany nie widzi blokady');
select is((select count(*)::int from public.reports), 0, 'zgłoszony nie widzi zgłoszenia');

-- Moderacja: admin ukrywa komentarz, anon już go nie widzi.
select tests.authenticate_as('admin@test.pl');
select is((select count(*)::int from public.reports), 1, 'admin widzi zgłoszenia');
select lives_ok($$
  update public.comments set status = 'hidden', moderation_note = 'Naruszenie zasad społeczności';
  update public.reports set status = 'actioned', resolved_by = auth.uid(), resolved_at = now(),
    resolution_note = 'Komentarz ukryty: obraźliwy język.';
$$, 'admin ukrywa komentarz i zamyka zgłoszenie z uzasadnieniem');

select tests.authenticate_as_anon();
select is((select count(*)::int from public.public_post_comments), 0, 'ukryty komentarz znika publicznie');
select throws_ok($$ select 1 from public.comments $$, '42501', null, 'anon nie czyta tabeli komentarzy');

select * from finish();
rollback;
