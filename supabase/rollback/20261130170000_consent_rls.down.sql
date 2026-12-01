-- Rollback migracji 20261130170000_consent_rls.sql. Nie dotyka danych — zdejmuje wymóg zgody w bazie
-- (bramka zgody zostaje tylko w aplikacji).

do $$
declare
  t text;
begin
  foreach t in array array['wellness_days', 'meals', 'nutrition_days', 'nutrition_settings', 'water_days',
                           'food_favorites', 'meal_templates', 'recipes']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_consent_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_consent_update', t);
  end loop;
end;
$$;

drop function if exists private.has_consent(public.consent_purpose);
