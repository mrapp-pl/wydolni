-- Rollback 20261222130150_plan_days_coach_insert: polityka jak w 20261102120000.
drop policy plan_days_insert on public.plan_days;
create policy plan_days_insert on public.plan_days for insert to authenticated
  with check (
    (user_id = (select auth.uid()) and (select private.age_verified()))
    or (private.coach_can(user_id, 'plan_write') and (select private.age_verified()))
  );
