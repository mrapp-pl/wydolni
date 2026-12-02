# ADR-001: Monorepo Expo + Next.js na Supabase i Vercel

- Data: 2026-10-28
- Status: przyjęta (właściciel, 28.10.2026 — „działamy” po przedstawieniu planu)
- Rozchodzi się z: wcześniejszymi doświadczeniami zespołu z innym projektem (własny VPS zamiast Supabase/Vercel)

## Kontekst
Wydolni potrzebuje od pierwszego dnia aplikacji natywnej (iOS/Android) i strony z SEO, przy minimalnym budżecie
i terminie bety ok. 4 tygodni. Aplikacja mobilna potrzebuje gotowego logowania (w tym Apple/Google), uprawnień
na poziomie wiersza i przechowywania plików (FIT/GPX). Dane obejmują dane o zdrowiu (art. 9 RODO).

## Decyzja
- Monorepo pnpm + Turborepo: `apps/web` (Next.js), `apps/mobile` (Expo), `packages/core` (logika z testami), `packages/ui-tokens`, `packages/db`, `packages/agents`.
- Baza, logowanie i pliki: **Supabase w regionie UE (Frankfurt)**; bezpieczeństwo danych przez **RLS** (inaczej niż filtrowanie w kodzie aplikacji w poprzednim projekcie zespołu — tu klient mobilny łączy się z bazą bezpośrednio, więc izolacja musi być w bazie).
- Hosting WWW: **Vercel** (Hobby tylko dla podglądów; od publicznego startu Pro, bo Hobby wyklucza użytek komercyjny). Alternatywa: Cloudflare Workers (OpenNext).
- Buildy mobilne: Expo EAS (darmowy próg).

## Dlaczego nie własny VPS
Własny serwer daje kontrolę i brak lock-inu, ale wymaga zbudowania od zera auth (z logowaniem Apple/Google),
API dla aplikacji mobilnej, storage, kopii i wydań — to tygodnie pracy, których przy tym terminie nie mamy.
Supabase to standardowy Postgres: dane i schemat da się przenieść `pg_dump`-em.

## Konsekwencje
- Polityki RLS są krytyczne: każda tabela ma polityki i testy (dwóch użytkowników, trener bez zaproszenia).
- DPA z Supabase i Vercel przed przetwarzaniem prawdziwych danych; obaj na liście podprocesorów.
- Supabase Free usypia projekt po tygodniu bez ruchu i nie ma kopii zapasowych → Pro przy publicznym starcie.
- Lekcje z kompendium nadal obowiązują: drill odtworzenia kopii przed prawdziwymi danymi, fail-closed, logi bez PII.

## Warunek powrotu (kiedy wracamy do VPS)
Gdy koszt Supabase + Vercel przekroczy koszt VPS w PL o > 300 zł/mies., gdy wymagania RODO/DPIA wykluczą
dostawcę albo gdy limity planu zaczną blokować produkt.
