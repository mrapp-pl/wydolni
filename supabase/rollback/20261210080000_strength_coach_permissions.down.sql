-- Rollback migracji 20261210080000_strength_coach_permissions.sql.
-- Postgres nie potrafi usunąć wartości z enuma. Wartości `strength_read` i `strength_write` zostają w typie
-- (są nieszkodliwe bez polityk z pliku 20261210080100). Wykonuj najpierw rollback 20261210080100_strength_module.
-- Gdyby typ trzeba było naprawdę oczyścić: odtworzyć coach_permission bez tych wartości i przepiąć
-- coach_links.permissions — tylko ręcznie, po decyzji właściciela.
select 1;
