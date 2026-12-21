-- Pełne zaproszenia trener ↔ sportowiec, część 1/2 (decyzja właściciela 21.12.2026): nowe wartości enumów.
-- Osobny plik, bo nowej wartości enuma nie wolno użyć w tej samej transakcji, w której ją dodano;
-- polityki i funkcje, które ich używają, są w 20261221090100_coach_invites_full.sql.
-- Rollback: supabase/rollback/20261221090000_coach_invites_full_enums.down.sql.

-- Trener widzi dziennik żywienia sportowca (posiłki, ustawienia dnia, ustawienia żywienia, woda) — tylko odczyt.
alter type public.coach_permission add value if not exists 'nutrition_read';
-- Zgoda sportowca na udostępnienie danych trenerowi (wersja + SHA-256 treści, id połączenia i zakres w metadata).
alter type public.legal_event_type add value if not exists 'coach_sharing_consented';
