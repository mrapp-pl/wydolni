-- plan_days: trener dopisuje tylko zaplanowany dzień bez startu (jak w aplikacji); reszta jak w 20261102120000.
-- Migracja nie zmienia żadnego wiersza. Rollback: supabase/rollback/20261222130150_plan_days_coach_insert.down.sql.
drop policy plan_days_insert on public.plan_days;
create policy plan_days_insert on public.plan_days for insert to authenticated
  with check (
    (select private.age_verified())
    and (
      user_id = (select auth.uid())
      or (private.coach_can(user_id, 'plan_write') and status = 'planned' and race_id is null)
    )
  );
