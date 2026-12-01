-- Dwie poprawki RLS po przeglądzie 20261130170000_consent_rls.sql i 20261130190000_ideas_voting.sql.
-- 1. Cele zdrowotne wymagają zgody health_data także w bazie. Reguła jak w packages/core/src/consent-scope.ts:
--    bez zgody tylko km na tydzień i czas na start; waga, kroki, sen i każdy inny rodzaj (fail-closed) — ze zgodą.
--    Polityki RESTRICTIVE jak w 20261130170000, SELECT i DELETE bez zmian.
-- 2. Pomysły: autor nie zmienia id ani created_at — limit 3 zgłoszeń na 24 h liczy po created_at.
-- Migracja niczego nie usuwa ani nie zmienia w danych.
-- Rollback: supabase/rollback/20261202090000_consent_goals_ideas_immutable.down.sql.

-- ============================================================================
-- 1. Zgoda na Dane o zdrowiu dla celów zdrowotnych
-- ============================================================================
drop policy if exists goals_consent_insert on public.goals;
create policy goals_consent_insert on public.goals as restrictive for insert to authenticated
  with check (kind in ('weekly_km', 'race_time') or (select private.has_consent('health_data')));
drop policy if exists goals_consent_update on public.goals;
create policy goals_consent_update on public.goals as restrictive for update to authenticated
  using (kind in ('weekly_km', 'race_time') or (select private.has_consent('health_data')))
  with check (kind in ('weekly_km', 'race_time') or (select private.has_consent('health_data')));

-- ============================================================================
-- 2. Niezmienne id i created_at pomysłu (obok autora)
-- ============================================================================
drop trigger if exists ideas_immutable on public.ideas;
create trigger ideas_immutable before update on public.ideas
  for each row execute function private.forbid_column_changes('id', 'author_id', 'created_at');
