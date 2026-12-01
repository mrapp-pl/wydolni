-- Rollback migracji 20261130190000_ideas_voting.sql.
-- UWAGA: usuwa pomysły i głosy użytkowników — tylko na pustej bazie albo po decyzji właściciela i z kopią.

drop view if exists public.public_ideas;
drop table if exists public.idea_votes, public.ideas;
drop function if exists private.idea_votable(uuid);
drop function if exists private.guard_idea_write();
