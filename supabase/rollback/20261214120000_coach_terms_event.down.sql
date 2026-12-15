-- Rollback migracji 20261214120000_coach_terms_event.sql.
-- Postgres nie potrafi usunąć wartości z enuma. Wartość `coach_terms_confirmed` zostaje w typie (nieszkodliwa bez
-- funkcji z 20261214120100). Wykonuj najpierw rollback 20261214120100_strength_coach_invite.
select 1;
