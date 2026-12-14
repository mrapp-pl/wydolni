-- Zaproszenie trenera do planu siłowego, część 1/2: typ zdarzenia prawnego dla potwierdzenia warunków przez trenera
-- (TRN-WARUNKI-002: trener przy przyjęciu zaproszenia potwierdza, że korzysta z danych zawodnika tylko w Serwisie).
-- Osobny plik, bo nowej wartości enuma nie wolno użyć w tej samej transakcji, w której ją dodano.
-- Rollback: supabase/rollback/20261214120000_coach_terms_event.down.sql.

alter type public.legal_event_type add value if not exists 'coach_terms_confirmed';
