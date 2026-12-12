-- Moduł treningu siłowego, część 1/2: nowe uprawnienia trenera (plan docs/plans/strength-training.md §3).
-- Osobny plik, bo nowej wartości enuma nie wolno użyć w tej samej transakcji, w której ją dodano;
-- polityki, które jej używają, są w 20261210080100_strength_module.sql.
-- Rollback: supabase/rollback/20261210080000_strength_coach_permissions.down.sql.

alter type public.coach_permission add value if not exists 'strength_read';   -- odczyt zapisu serii sportowca + odpowiedź trenera
alter type public.coach_permission add value if not exists 'strength_write';  -- układanie programów, sesji i ćwiczeń sportowca
