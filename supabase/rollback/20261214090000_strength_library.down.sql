-- Rollback migracji 20261214090000_strength_library.sql.
-- UWAGA: usuwa własne biblioteki ćwiczeń (nazwy i linki do filmów) — tylko po decyzji właściciela i z kopią.
-- Plany i zapisy treningów zostają (nie zależą od tej tabeli).

drop table if exists public.strength_library;
