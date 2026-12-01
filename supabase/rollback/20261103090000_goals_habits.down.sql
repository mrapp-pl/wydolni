-- Rollback migracji 20261103090000_goals_habits.sql.
-- UWAGA: usuwa cele, nawyki i wpisy nastroju/energii — tylko na pustej bazie albo po decyzji właściciela i z kopią.

drop table if exists public.habit_logs, public.habits, public.goals;

alter table public.wellness_days
  drop column if exists mood,
  drop column if exists energy;
