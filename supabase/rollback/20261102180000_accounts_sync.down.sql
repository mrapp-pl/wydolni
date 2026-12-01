-- Rollback migracji 20261102180000_accounts_sync.sql.
-- UWAGA: usuwa ustawienia żywienia, typ użytkownika i cel z profili oraz zapisane strumienie aktywności —
-- tylko na pustej bazie albo po decyzji właściciela i z kopią zapasową.

drop function if exists public.delete_my_account(text);

-- Jednostki z seeda (plan_days/activities.catalog_unit_id → null przez FK on delete set null).
delete from public.catalog_units where id::text like 'c47a1000-0000-4000-8000-%';

alter table public.activity_streams
  drop column if exists privacy_zone_pending,
  drop column if exists route_endpoints,
  drop column if exists step_s,
  drop column if exists samples,
  drop column if exists source_format;

drop table if exists public.nutrition_days, public.nutrition_settings;

alter table public.profiles
  drop column if exists start_goal,
  drop column if exists user_type;

drop type if exists public.nutrition_day_kind, public.biological_sex, public.start_goal, public.user_type;
