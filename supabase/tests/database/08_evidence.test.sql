-- Zgody i zdarzenia prawne: zapis przez funkcje, odczyt tylko własnych, append-only, przeżywają usunięcie konta.
begin;
select plan(13);

select tests.create_user('a@test.pl');
select tests.create_user('b@test.pl');

select tests.authenticate_as('a@test.pl');
select lives_ok($$
  select public.record_consent('health_data', true, 'zgoda-zdrowie-v1', repeat('a', 64), 'ios');
  select public.record_consent('nutrition_data', true, 'zgoda-zywienie-v1', repeat('b', 64), 'ios');
  select public.record_consent('nutrition_data', false, 'zgoda-zywienie-v1', repeat('b', 64), 'ios');
  select public.record_document_acceptance('terms', '2026-11-01', repeat('c', 64));
$$, 'zgody, wycofanie i akceptacja dokumentu zapisane przez funkcje');
select is((select count(*)::int from public.consents), 3, 'właściciel widzi swoje zgody (z historią wycofania)');
select is((select count(*)::int from public.legal_events), 1, 'właściciel widzi swoje akceptacje');
select throws_ok(
  $$ insert into public.consents (user_id, purpose, granted, document_version, text_hash, channel)
     values (auth.uid(), 'ai_features', true, 'v1', repeat('d', 64), 'web') $$,
  '42501', null, 'zgody nie zapisuje się bezpośrednio'
);
select throws_ok($$ update public.consents set granted = false $$, '42501', null, 'klient nie zmienia zgód');

select tests.authenticate_as('b@test.pl');
select is((select count(*)::int from public.consents) + (select count(*)::int from public.legal_events), 0,
  'inny użytkownik nie widzi cudzych zgód');

select tests.authenticate_as_anon();
select throws_ok($$ select public.record_consent('health_data', true, 'v1', repeat('a', 64), 'web') $$,
  '42501', null, 'anon nie zapisze zgody');

-- Serwer (nawet postgres/service_role) nie zmieni ani nie usunie dowodu.
select tests.clear_authentication();
select throws_ok($$ update public.consents set granted = false $$, '42501', null, 'append-only: UPDATE zablokowany także dla serwera');
select throws_ok($$ delete from public.legal_events $$, '42501', null, 'append-only: DELETE zablokowany bez trybu retencji');
select throws_ok($$ truncate public.consents $$, '42501', null, 'append-only: TRUNCATE zablokowany');

-- Usunięcie konta: pseudonim, potem kasowanie użytkownika; dane znikają, dowody zostają (bez kaskady).
update public.consents set user_pseudonym = 'hmac:test' where user_id = tests.user_id('a@test.pl');
delete from auth.users where email = 'a@test.pl';
select is((select count(*)::int from public.consents where user_id is null and user_pseudonym = 'hmac:test'), 3,
  'dowody zgód przeżyły usunięcie konta (z pseudonimem)');
select is((select count(*)::int from public.profiles where id not in (select id from auth.users)), 0,
  'profil usunięty kaskadowo razem z kontem');

select lives_ok($$
  set local wydolni.evidence_retention = 'on';
  delete from public.legal_events where user_id is null;
$$, 'runner retencji usuwa dowody po terminie');

select * from finish();
rollback;
