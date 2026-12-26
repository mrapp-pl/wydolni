-- Rollback 20261222130100_profile_read_scope: polityka jak w 20261102120000.
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_linked_with(id));
