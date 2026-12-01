-- Anonim widzi tylko katalog i opublikowane wpisy; treści, newsy i przebiegi agentów zapisuje tylko admin.
begin;
select plan(20);

select tests.create_user('admin@test.pl');
select tests.make_admin('admin@test.pl');
select tests.create_user('a@test.pl');

-- Zwykły użytkownik nie zapisze treści.
select tests.authenticate_as('a@test.pl');
select throws_ok($$ insert into public.posts (slug, title, body_md) values ('x', 'x', 'x') $$,
  '42501', null, 'zwykły użytkownik nie tworzy wpisów');
select throws_ok($$ insert into public.catalog_units (code, name, category, intensity, description) values ('X1', 'x', 'E', 'E', 'x') $$,
  '42501', null, 'zwykły użytkownik nie edytuje katalogu');
select throws_ok($$ insert into public.agent_runs (agent) values ('editor') $$,
  '42501', null, 'zwykły użytkownik nie zapisuje przebiegów agentów');
select throws_ok($$ insert into public.news_items (url, source_name, title, facts) values ('https://x.pl', 'x', 'x', 'x') $$,
  '42501', null, 'zwykły użytkownik nie zapisuje newsów');

-- Admin (app_metadata.role = admin w JWT).
select tests.authenticate_as('admin@test.pl');
select lives_ok($$
  insert into public.catalog_units (code, name, category, intensity, description, is_published)
  values ('X1', 'Rozbieganie', 'E', 'E', 'Spokojny bieg.', true), ('X2', 'Szkic', 'E', 'E', 'Nieopublikowane.', false)
$$, 'admin dodaje jednostki katalogu');
select lives_ok($$
  insert into public.agent_runs (agent, model, status, cost_pln) values ('editor', 'claude-sonnet-5-5', 'succeeded', 0.42);
  insert into public.news_items (url, source_name, title, facts) values ('https://example.pl/a', 'Example', 'Tytuł', 'Fakt.');
$$, 'admin zapisuje przebiegi agentów i newsy');
select throws_ok($$
  insert into public.posts (slug, title, body_md, status, published_at) values ('bez-akceptacji', 'T', 'B', 'published', now())
$$, '23514', null, 'publikacja bez akceptacji człowieka odrzucona');
select lives_ok($$
  insert into public.posts (slug, title, body_md, status, published_at, reviewed_by, reviewed_at, ai_assisted, ai_disclosure)
  values ('przeglad-tygodnia-1', 'Przegląd', 'Treść', 'published', now() - interval '1 minute', auth.uid(), now(),
          true, 'Przygotowane z pomocą AI, sprawdzone przez redakcję.');
  insert into public.posts (slug, title, body_md) values ('szkic', 'Szkic', 'Treść');
  insert into public.post_sources (post_id, url, source_name) select id, 'https://example.pl/a', 'Example' from public.posts;
$$, 'admin publikuje wpis po akceptacji i zapisuje szkic');
select is((select count(*)::int from public.posts), 2, 'admin widzi szkice');

-- Anonim.
select tests.authenticate_as_anon();
select is((select count(*)::int from public.catalog_units where code like 'X%'), 1, 'anon widzi tylko opublikowane jednostki');
select is((select count(*)::int from public.posts), 1, 'anon widzi tylko opublikowane wpisy');
select is((select count(*)::int from public.post_sources), 1, 'anon widzi źródła tylko opublikowanych wpisów');
select throws_ok($$ select 1 from public.news_items $$, '42501', null, 'anon nie czyta newsów');
select throws_ok($$ select 1 from public.agent_runs $$, '42501', null, 'anon nie czyta przebiegów agentów');
select throws_ok($$ select 1 from public.wellness_days $$, '42501', null, 'anon nie czyta regeneracji');
select throws_ok($$ select 1 from public.meals $$, '42501', null, 'anon nie czyta posiłków');
select throws_ok($$ insert into public.posts (slug, title, body_md) values ('y', 'y', 'y') $$,
  '42501', null, 'anon nie zapisuje wpisów');
select is((select count(*)::int from public.public_profiles), 0, 'anon nie widzi profili prywatnych');

-- Zwykły zalogowany użytkownik: to samo co anon w treściach admina.
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.news_items) + (select count(*)::int from public.agent_runs), 0,
  'zwykły użytkownik nie widzi newsów ani przebiegów agentów');
select is((select count(*)::int from public.posts), 1, 'zwykły użytkownik widzi tylko opublikowane wpisy');

select * from finish();
rollback;
