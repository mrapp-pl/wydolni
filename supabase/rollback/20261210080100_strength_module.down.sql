-- Rollback migracji 20261210080100_strength_module.sql.
-- UWAGA: usuwa programy siłowe, zapisy ćwiczeń i serii oraz wybór modułów — tylko na pustej bazie albo po decyzji
-- właściciela i z kopią.

drop table if exists public.strength_set_logs, public.strength_exercise_logs, public.strength_prescriptions,
  public.strength_sessions, public.strength_programs;
drop function if exists private.strength_has_logs(text, uuid);
drop function if exists private.guard_strength_coach_reply();
drop function if exists private.guard_strength_program_author();
alter table public.profiles drop column if exists modules;
