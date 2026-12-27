-- Rollback migracji 20261222120000_coach_zones_write_enums.sql.
-- Postgres nie potrafi usunąć wartości z enuma: `coach_sharing_withdrawn` (legal_event_type) zostaje w typie i jest
-- nieszkodliwa bez funkcji z 20261222120100 (dowody w legal_events z tą wartością muszą zostać).
-- Wykonuj najpierw rollback 20261222120100_coach_zones_write.
select 1;
