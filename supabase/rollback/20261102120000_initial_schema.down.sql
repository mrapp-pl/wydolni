-- Rollback migracji 20261102120000_initial_schema.sql.
-- UWAGA: usuwa wszystkie dane aplikacji (także dowody zgód) — tylko na pustej bazie albo po decyzji właściciela
-- i z kopią zapasową. Pliki w Storage usuń przez Storage API przed usunięciem bucketu.

drop policy if exists activity_files_select on storage.objects;
drop policy if exists activity_files_owner_insert on storage.objects;
drop policy if exists activity_files_owner_update on storage.objects;
drop policy if exists activity_files_owner_delete on storage.objects;
delete from storage.buckets where id = 'activity-files';

drop trigger if exists on_auth_user_created on auth.users;

drop view if exists public.public_post_comments, public.public_shoes, public.public_race_results,
  public.public_races, public.public_profiles;

drop function if exists public.create_coach_invite(text, public.coach_permission[]);
drop function if exists public.accept_coach_invite(text);
drop function if exists public.record_consent(public.consent_purpose, boolean, text, text, public.consent_channel);
drop function if exists public.record_document_acceptance(public.legal_document, text, text);

-- Tabele dowodowe mają trigger append-only (blokuje TRUNCATE); DROP TABLE go nie uruchamia.
drop table if exists
  public.legal_events, public.consents, public.blocks, public.reports, public.comments, public.post_sources,
  public.posts, public.news_items, public.agent_runs, public.meals, public.recipes, public.foods,
  public.wellness_days, public.athlete_zones, public.race_results, public.activity_streams, public.activities,
  public.plan_days, public.races, public.shoes, public.catalog_units, public.coach_links, public.profiles;

drop schema if exists private cascade;

drop type if exists
  public.legal_event_type, public.legal_document, public.consent_channel, public.consent_purpose,
  public.report_status, public.report_reason, public.report_target, public.comment_status,
  public.agent_run_status, public.agent_kind, public.news_status, public.post_status, public.shoe_status,
  public.shoe_role, public.food_source, public.meal_type, public.race_status, public.race_priority,
  public.plan_day_status, public.training_phase, public.stream_format, public.activity_sport, public.zone_source,
  public.coach_permission, public.coach_link_status, public.profile_public_field, public.athlete_level,
  public.data_source;
