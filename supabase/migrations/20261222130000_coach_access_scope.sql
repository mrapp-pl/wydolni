-- Zakres dostępu połączonych kont. Migracja nie zmienia żadnego wiersza i jest zgodna z poprzednią wersją aplikacji.
-- Rollback: supabase/rollback/20261222130000_coach_access_scope.down.sql.

-- 1. linked_profiles: to, czego aplikacja potrzebuje o drugiej stronie aktywnego połączenia: imię,
--    a poziom tylko razem z planem (potrzebny do liczenia treningów).
create view public.linked_profiles with (security_barrier = true) as
select
  p.id,
  p.display_name,
  case when private.coach_can(p.id, 'plan_read') then p.level end as level
from public.profiles p
where private.is_linked_with(p.id);
comment on view public.linked_profiles is
  'Profil drugiej strony aktywnego połączenia trener–sportowiec: imię i (z plan_read) poziom. Nic więcej.';
revoke all on public.linked_profiles from public, anon, authenticated;
grant select on public.linked_profiles to authenticated;

-- 2. comments: wątek aktywności edytuje się tylko, dopóki autor widzi aktywność; właściciel aktywności może usunąć
--    każdy wpis pod nią.
drop policy comments_update on public.comments;
create policy comments_update on public.comments for update to authenticated
  using (
    (author_id = (select auth.uid())
      and (activity_id is null or exists (select 1 from public.activities a where a.id = comments.activity_id)))
    or (select private.is_admin())
  )
  with check (
    (author_id = (select auth.uid())
      and (activity_id is null or exists (select 1 from public.activities a where a.id = comments.activity_id)))
    or (select private.is_admin())
  );

drop policy comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (
    author_id = (select auth.uid())
    or (select private.is_admin())
    or (activity_id is not null and exists (
      select 1 from public.activities a where a.id = comments.activity_id and a.user_id = (select auth.uid())))
  );

-- 3. plan_days: trener usuwa tylko zaplanowany dzień bez notatki sportowca i bez startu (jak w aplikacji).
drop policy plan_days_delete on public.plan_days;
create policy plan_days_delete on public.plan_days for delete to authenticated
  using (
    user_id = (select auth.uid())
    or (private.coach_can(user_id, 'plan_write') and status = 'planned' and athlete_note is null and race_id is null)
  );

-- Zmiana dnia przez trenera: nigdy status ani start; w dniu wykonanym, pominiętym albo startowym tylko coach_note.
create function private.guard_coach_plan_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_free constant text[] := '{coach_note,updated_at,updated_by}';
begin
  if not private.is_client_role() or new.user_id is not distinct from auth.uid() then
    return new;
  end if;
  if new.status is distinct from old.status or new.race_id is distinct from old.race_id then
    raise exception 'coach cannot change status or race' using errcode = '42501';
  end if;
  if (old.status <> 'planned' or old.race_id is not null)
     and (to_jsonb(new) - v_free) is distinct from (to_jsonb(old) - v_free) then
    raise exception 'coach can only add a note to this day' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_coach_plan_update() from public, anon, authenticated;
create trigger plan_days_coach_update before update on public.plan_days
  for each row execute function private.guard_coach_plan_update();
