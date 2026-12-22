-- Trener wpisuje wyniki badań i strefy sportowca, część 1/2 (decyzja właściciela 22.12.2026): nowa wartość enuma.
-- Osobny plik, bo nowej wartości enuma nie wolno użyć w tej samej transakcji, w której ją dodano;
-- funkcje, które jej używają, są w 20261222120100_coach_zones_write.sql.
-- Rollback: supabase/rollback/20261222120000_coach_zones_write_enums.down.sql.

-- Sportowiec wycofał część zgody na współpracę z trenerem (id połączenia i zakres po zmianie w metadata).
alter type public.legal_event_type add value if not exists 'coach_sharing_withdrawn';
