-- Zapadki schematu: RLS i polityki na każdej tabeli, anon tylko tam, gdzie publicznie, dowody bez kaskad.
begin;
select plan(10);

select tables_are('public', array[
  'profiles', 'athlete_zones', 'coach_links', 'activities', 'activity_streams', 'plan_days', 'catalog_units',
  'races', 'race_results', 'wellness_days', 'meals', 'foods', 'recipes', 'shoes', 'posts', 'post_sources',
  'news_items', 'agent_runs', 'comments', 'reports', 'blocks', 'consents', 'legal_events',
  'nutrition_settings', 'nutrition_days',
  'goals', 'habits', 'habit_logs',
  'food_favorites', 'meal_templates', 'water_days',
  'coach_athletes', 'ai_sessions', 'ai_messages', 'ai_settings', 'ai_usage',
  'ideas', 'idea_votes',
  'strength_programs', 'strength_sessions', 'strength_prescriptions', 'strength_exercise_logs', 'strength_set_logs',
  'strength_library'
], 'lista tabel public jest znana (nowa tabela = polityki + test)');

select views_are('public', array[
  'public_profiles', 'public_races', 'public_race_results', 'public_shoes', 'public_post_comments', 'public_ideas',
  'linked_profiles', 'linked_wellness_days', 'linked_races', 'linked_race_results', 'linked_meals'
], 'tylko znane widoki publiczne');

select is_empty($$
  select tablename from pg_tables where schemaname = 'public' and not rowsecurity
$$, 'RLS włączone na każdej tabeli public');

select is_empty($$
  select t.tablename from pg_tables t
  where t.schemaname = 'public'
    and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.tablename)
$$, 'każda tabela public ma przynajmniej jedną politykę');

select is_empty($$
  select table_name, privilege_type from information_schema.role_table_grants
  where table_schema = 'public' and grantee = 'anon'
    and not (privilege_type = 'SELECT' and table_name in (
      'catalog_units', 'posts', 'post_sources',
      'public_profiles', 'public_races', 'public_race_results', 'public_shoes', 'public_post_comments', 'public_ideas'))
$$, 'anon ma tylko SELECT i tylko na katalogu, blogu i widokach publicznych');

select is_empty($$
  select table_name, privilege_type from information_schema.role_table_grants
  where table_schema = 'public' and grantee = 'authenticated'
    and table_name like 'public\_%' and privilege_type <> 'SELECT'
$$, 'widoki publiczne tylko do odczytu (zapis przez widok ominąłby RLS)');

select is_empty($$
  select table_name from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type = 'TRUNCATE'
$$, 'klient nie ma TRUNCATE (omija RLS)');

select set_eq($$
  select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
$$, array['coach_invite_preview'],
  'anon wywoła tylko podgląd zaproszenia trenera (ważne?, kierunek, adres zamaskowany, imię) — żadnej innej funkcji RPC');

select is_empty($$
  select conname from pg_constraint
  where conrelid in ('public.consents'::regclass, 'public.legal_events'::regclass)
    and contype = 'f' and confdeltype = 'c'
$$, 'tabele dowodowe bez kaskad');

select is(
  (select public from storage.buckets where id = 'activity-files'), false,
  'bucket activity-files jest prywatny'
);

select * from finish();
rollback;
