-- Konta 16+, profil prywatny domyślnie, publicznie tylko pola zaznaczone.
begin;
select plan(13);

select throws_ok(
  format('select tests.create_user(%L, %s)', 'kid@test.pl', extract(year from now())::int - 10),
  '23514', null, 'rejestracja poniżej 16 lat odrzucona'
);
select lives_ok($$ select tests.create_user('a@test.pl') $$, 'rejestracja 16+ przechodzi');
select tests.create_user('b@test.pl');
select tests.create_user('oauth@test.pl', null);

-- Konto z Apple/Google bez roku urodzenia: nie zapisze danych, dopóki nie uzupełni wieku.
select tests.authenticate_as('oauth@test.pl');
select throws_ok(
  $$ insert into public.shoes (brand, model) values ('Brand', 'Model') $$,
  '42501', null, 'bez potwierdzonego wieku nie da się zapisać danych'
);
select throws_ok(
  $$ update public.profiles set birth_year = 1995 where id = auth.uid() $$,
  '23514', null, 'rok urodzenia bez oświadczenia 16+ odrzucony'
);
select throws_ok(
  format('update public.profiles set birth_year = %s, age_confirmed_at = now() where id = auth.uid()',
         extract(year from now())::int - 12),
  '23514', null, 'uzupełnienie wieku poniżej 16 lat odrzucone'
);
update public.profiles set birth_year = 1995, age_confirmed_at = now() where id = auth.uid();
select lives_ok(
  $$ insert into public.shoes (brand, model) values ('Brand', 'Model') $$,
  'po potwierdzeniu wieku zapis działa'
);

-- Profil widzi tylko właściciel.
select tests.authenticate_as('a@test.pl');
select is((select count(*)::int from public.profiles), 1, 'biegacz widzi tylko swój profil');
select is_empty(
  format('update public.profiles set display_name = %L where id = %L returning id', 'hack', tests.user_id('b@test.pl')),
  'nie da się zmienić cudzego profilu'
);

-- Widok publiczny: tylko profile is_public i tylko zaznaczone pola.
update public.profiles set bio = 'Biegam', level = 'B', is_public = true, public_fields = '{bio}' where id = auth.uid();
select tests.authenticate_as_anon();
select throws_ok($$ select 1 from public.profiles $$, '42501', null, 'anon nie czyta tabeli profiles');
select is((select count(*)::int from public.public_profiles), 1, 'anon widzi tylko profil publiczny');
select is(
  (select row(bio, level::text) from public.public_profiles),
  row('Biegam'::text, null::text),
  'publicznie tylko zaznaczone pola (bio tak, poziom nie)'
);
select throws_ok(
  $$ update public.public_profiles set display_name = 'x' $$,
  '42501', null, 'zapis przez widok publiczny zablokowany'
);

select tests.authenticate_as('b@test.pl');
select throws_ok(
  $$ update public.public_profiles set display_name = 'x' $$,
  '42501', null, 'zalogowany też nie pisze przez widok'
);

select * from finish();
rollback;
