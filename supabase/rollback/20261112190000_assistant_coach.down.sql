-- Rollback migracji 20261112190000_assistant_coach.sql.
-- UWAGA: usuwa karty podopiecznych, rozmowy z AI, własne instrukcje i licznik zużycia AI — tylko na pustej bazie
-- albo po decyzji właściciela i z kopią.

drop table if exists public.ai_usage, public.ai_settings, public.ai_messages, public.ai_sessions, public.coach_athletes;
