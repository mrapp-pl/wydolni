-- Żywienie+ (F2-4): porcje i sztuki produktu, indeks glikemiczny, przetworzenie (NOVA), cukry/błonnik/sód
-- w posiłkach, ulubione produkty, szablony posiłków i licznik wody.
-- Migracja tylko dodaje (kolumny nullable, nowe tabele) — istniejące dane bez zmian. Rollback:
-- supabase/rollback/20261102235900_nutrition_plus.down.sql.
-- Wszystko to dane żywieniowe (art. 9): tylko właściciel, bez dostępu trenera i bez widoków publicznych.

-- ============================================================================
-- 1. Produkty: porcja, sztuka, IG, NOVA
-- ============================================================================

alter table public.foods
  add column serving_g numeric(6, 1) check (serving_g > 0),
  add column piece_g numeric(6, 1) check (piece_g > 0),
  add column glycemic_index smallint check (glycemic_index between 0 and 110),
  add column nova_group smallint check (nova_group between 1 and 4);

comment on column public.foods.serving_g is 'Gramatura porcji (np. z etykiety); null = brak porcji.';
comment on column public.foods.piece_g is 'Gramatura sztuki (np. jajko 60 g); null = brak sztuki.';
comment on column public.foods.glycemic_index is 'Indeks glikemiczny (opcjonalny, wpis użytkownika).';
comment on column public.foods.nova_group is 'Stopień przetworzenia NOVA 1–4 (z Open Food Facts albo ręcznie).';

-- ============================================================================
-- 2. Posiłki: jednostka ilości i migawka cukrów, błonnika, sodu
-- ============================================================================

alter table public.meals
  add column amount_unit text check (amount_unit in ('g', 'serving', 'piece')),
  add column sugar_g numeric(6, 1) check (sugar_g >= 0),
  add column fiber_g numeric(6, 1) check (fiber_g >= 0),
  add column sodium_mg numeric(7, 0) check (sodium_mg >= 0);

comment on column public.meals.amount_unit is
  'Jak wpisano ilość: g (grams), serving / piece (servings = liczba porcji/sztuk, grams = przeliczone).';
comment on column public.meals.sodium_mg is 'Sód w mg (sól × 400); null = brak danych na etykiecie.';

-- ============================================================================
-- 3. Nowe tabele
-- ============================================================================

create table public.food_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  food_id uuid not null references public.foods (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, food_id)
);
comment on table public.food_favorites is 'Ulubione produkty użytkownika (własne albo współdzielone). Tylko właściciel.';

create table public.meal_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  meal_type public.meal_type,
  -- [{ name, food_id?, recipe_id?, grams?, servings?, amount_unit?, kcal, protein_g, carbs_g, fat_g, sugar_g, fiber_g, sodium_mg }]
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.meal_templates is 'Szablony posiłków (zestaw zapisany jako jeden posiłek). Dane żywieniowe — tylko właściciel.';
create index meal_templates_user_created on public.meal_templates (user_id, created_at desc, id desc);

create table public.water_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  ml integer not null default 0 check (ml between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);
comment on table public.water_days is 'Woda wypita w danym dniu (ml). Dane zdrowotne — tylko właściciel.';

-- ============================================================================
-- 4. Triggery (jak w schemacie początkowym)
-- ============================================================================

do $$
declare
  t text;
begin
  foreach t in array array['food_favorites', 'meal_templates', 'water_days'] loop
    execute format(
      'create trigger %I before insert on public.%I for each row execute function private.enforce_server_defaults()',
      t || '_server_defaults', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_updated_at', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.forbid_column_changes(''id'', ''user_id'', ''created_at'')',
      t || '_immutable', t);
  end loop;
end;
$$;

-- ============================================================================
-- 5. RLS — tylko właściciel (bez trenera, bez anon)
-- ============================================================================

alter table public.food_favorites enable row level security;
alter table public.meal_templates enable row level security;
alter table public.water_days enable row level security;

-- Ulubiony może być tylko produkt widoczny dla właściciela (własny albo współdzielony).
create policy food_favorites_owner_select on public.food_favorites for select to authenticated
  using (user_id = (select auth.uid()));
create policy food_favorites_owner_insert on public.food_favorites for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (select private.age_verified())
    and exists (select 1 from public.foods f where f.id = food_id)
  );
create policy food_favorites_owner_update on public.food_favorites for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.foods f where f.id = food_id));
create policy food_favorites_owner_delete on public.food_favorites for delete to authenticated
  using (user_id = (select auth.uid()));

create policy meal_templates_owner_select on public.meal_templates for select to authenticated
  using (user_id = (select auth.uid()));
create policy meal_templates_owner_insert on public.meal_templates for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()));
create policy meal_templates_owner_update on public.meal_templates for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy meal_templates_owner_delete on public.meal_templates for delete to authenticated
  using (user_id = (select auth.uid()));

create policy water_days_owner_select on public.water_days for select to authenticated
  using (user_id = (select auth.uid()));
create policy water_days_owner_insert on public.water_days for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()));
create policy water_days_owner_update on public.water_days for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy water_days_owner_delete on public.water_days for delete to authenticated
  using (user_id = (select auth.uid()));

-- ============================================================================
-- 6. Uprawnienia ról (obrona w głąb obok RLS)
-- ============================================================================

revoke all on public.food_favorites, public.meal_templates, public.water_days from anon;
revoke truncate, references, trigger on public.food_favorites, public.meal_templates, public.water_days
  from authenticated;
