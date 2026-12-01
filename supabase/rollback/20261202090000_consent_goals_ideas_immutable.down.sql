-- Rollback migracji 20261202090000_consent_goals_ideas_immutable.sql. Nie dotyka danych — zdejmuje wymóg zgody
-- dla celów w bazie i przywraca blokadę samego autora pomysłu.

drop policy if exists goals_consent_insert on public.goals;
drop policy if exists goals_consent_update on public.goals;

drop trigger if exists ideas_immutable on public.ideas;
create trigger ideas_immutable before update on public.ideas
  for each row execute function private.forbid_column_changes('author_id');
