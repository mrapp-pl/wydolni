-- Zgody z art. 9 RODO sprawdzane w bazie (zgłoszenie #4; decyzja właściciela 30.11.2026).
-- Dotąd bramkę zgody miała tylko aplikacja — klient omijający UI mógł zapisać dane zdrowotne i żywieniowe bez zgody.
-- Teraz INSERT i UPDATE na tabelach z zakresu zgód (packages/core/src/consent-scope.ts) wymaga aktualnej zgody:
--   health_data    → wellness_days
--   nutrition_data → meals, nutrition_days, nutrition_settings, water_days, food_favorites, meal_templates, recipes
-- Polityki są RESTRICTIVE, więc nie ruszają istniejących polityk właściciela. SELECT i DELETE bez zmian: wycofanie
-- zgody kasuje dane (aplikacja), a odczyt własnych danych zostaje (dostęp do danych, art. 15).
-- `foods` poza zakresem w bazie: katalog produktów jest współdzielony (wiersze admina), nie jest daną osobową.
-- Migracja niczego nie usuwa ani nie zmienia w danych; serwer (service_role) omija RLS jak dotychczas.

-- Czy zalogowany użytkownik ma aktualną zgodę (najnowszy wiersz dla celu: granted = true). Brak wpisu = brak zgody.
create function private.has_consent(p_purpose public.consent_purpose)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select c.granted from public.consents c
     where c.user_id = auth.uid() and c.purpose = p_purpose
     order by c.created_at desc, c.id desc
     limit 1),
    false);
$$;

revoke all on function private.has_consent(public.consent_purpose) from public, anon;
grant execute on function private.has_consent(public.consent_purpose) to authenticated;

do $$
declare
  t text;
  p text;
begin
  for t, p in
    select * from (values
      ('wellness_days', 'health_data'),
      ('meals', 'nutrition_data'),
      ('nutrition_days', 'nutrition_data'),
      ('nutrition_settings', 'nutrition_data'),
      ('water_days', 'nutrition_data'),
      ('food_favorites', 'nutrition_data'),
      ('meal_templates', 'nutrition_data'),
      ('recipes', 'nutrition_data')
    ) v (t, p)
  loop
    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated with check ((select private.has_consent(%L)))',
      t || '_consent_insert', t, p);
    execute format(
      'create policy %I on public.%I as restrictive for update to authenticated using ((select private.has_consent(%L))) with check ((select private.has_consent(%L)))',
      t || '_consent_update', t, p, p);
  end loop;
end;
$$;
