-- profiles: odczyt tabeli przez właściciela; druga strona połączenia czyta widok linked_profiles (20261222130000).
-- Wdrażać dopiero, gdy działająca aplikacja czyta linked_profiles. Migracja nie zmienia żadnego wiersza.
-- Rollback: supabase/rollback/20261222130100_profile_read_scope.down.sql.
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
