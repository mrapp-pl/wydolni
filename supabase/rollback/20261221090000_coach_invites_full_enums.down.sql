-- Rollback migracji 20261221090000_coach_invites_full_enums.sql.
-- Postgres nie potrafi usunąć wartości z enuma. Wartości `nutrition_read` (coach_permission) i
-- `coach_sharing_consented` (legal_event_type) zostają w typach — są nieszkodliwe bez polityk i funkcji z
-- 20261221090100. Wykonuj najpierw rollback 20261221090100_coach_invites_full. Gdyby typ trzeba było naprawdę
-- oczyścić: odtworzyć enum bez tych wartości i przepiąć kolumny — tylko ręcznie, po decyzji właściciela
-- (dowody w legal_events z `coach_sharing_consented` muszą zostać).
select 1;
