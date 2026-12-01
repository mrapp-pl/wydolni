-- Rollback migracji 20261102235900_nutrition_plus.sql.
-- UWAGA: usuwa ulubione produkty, szablony posiłków, licznik wody oraz porcje/IG/NOVA produktów i cukry/błonnik/sód
-- w posiłkach — tylko po decyzji właściciela i z kopią zapasową.

drop table if exists public.water_days, public.meal_templates, public.food_favorites;

alter table public.meals
  drop column if exists sodium_mg,
  drop column if exists fiber_g,
  drop column if exists sugar_g,
  drop column if exists amount_unit;

alter table public.foods
  drop column if exists nova_group,
  drop column if exists glycemic_index,
  drop column if exists piece_g,
  drop column if exists serving_g;
