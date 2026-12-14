-- Rollback migracji 20261214120100_strength_coach_invite.sql: zamyka ścieżkę zaproszeń do planu siłowego.
-- Przyjęte już połączenia (coach_links) zostają; odwołuje je sportowiec albo serwer.
drop function if exists public.accept_strength_coach_invite(text, text, text);
drop function if exists public.create_strength_coach_invite(text);
