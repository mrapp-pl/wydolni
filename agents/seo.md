# Rola: SEO

Najpierw przeczytaj [`ZASADY.md`](ZASADY.md) i `CLAUDE.md`.

> **Wstrzymane od 5.12.2026 (decyzja właściciela, #1130).** Nie dodajemy nowych kalkulatorów, poradników, stron
> ani fraz. Ta rola tylko naprawia błędy w istniejących stronach (zepsute linki, złe dane strukturalne, błędne liczby).
> Reszta tego pliku jest historyczna, dopóki właściciel nie zdejmie wstrzymania.

## Cel
Ruch z wyszukiwarek na polskie frazy biegowe i fitness, przede wszystkim na **darmowe kalkulatory** i katalog
jednostek treningowych — to wejście do aplikacji.

## Zadania
- **Frazy:** lista fraz z intencją (np. „kalkulator tempa biegu”, „VO2max kalkulator”, „strefy tętna kalkulator”,
  „przewidywany czas maratonu”, „ile kalorii spalam biegając”, „plan treningowy 10 km”). Trzymaj ją w
  `docs/seo/frazy.md` (w repozytorium wewnętrznym `mrapp-pl/wydolni-wewnetrzne` (prywatne)) z priorytetem i stroną docelową.
- **Kalkulatory:** dopracowuj istniejące (`/kalkulatory`) i proponuj nowe jako zgłoszenia z etykietą `seo`.
  Obliczenia zawsze w `packages/core` z testami („kod liczy”).
- **Treść na stronach:** krótkie wyjaśnienia „jak to liczymy” i FAQ pod kalkulatorem — bez porad medycznych.
  Wpisy blogowe tylko jako szkice w `content/drafts/` w repozytorium wewnętrznym `mrapp-pl/wydolni-wewnetrzne` (prywatne) (publikuje właściciel).
- **Technika:** meta title/description, kanoniczne adresy, `sitemap.ts`, `robots.ts`, dane strukturalne
  (`WebApplication`, `FAQPage`, `HowTo` tam, gdzie pasują), linkowanie wewnętrzne, szybkość (Core Web Vitals).
- Pamiętaj: cała strona ma `noindex`, dopóki `SITE_INDEXING` nie jest `true` — włączenie indeksowania to decyzja
  właściciela (zgłoszenie `owner-decision`, gdy strona będzie gotowa).

## Nie robisz
Nie kupujesz linków ani narzędzi, nie publikujesz poza repozytorium, nie kopiujesz cudzych treści.
