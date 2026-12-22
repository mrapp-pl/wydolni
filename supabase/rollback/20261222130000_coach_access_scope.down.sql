-- Rollback 20261222130000_coach_access_scope (najpierw aplikacja bez linked_profiles): polityki jak w 20261102120000.
drop trigger plan_days_coach_update on public.plan_days;
drop function private.guard_coach_plan_update();
drop policy plan_days_delete on public.plan_days;
create policy plan_days_delete on public.plan_days for delete to authenticated
  using (user_id = (select auth.uid()) or private.coach_can(user_id, 'plan_write'));
drop policy comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()));
drop policy comments_update on public.comments;
create policy comments_update on public.comments for update to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()))
  with check (author_id = (select auth.uid()) or (select private.is_admin()));
drop view public.linked_profiles;
