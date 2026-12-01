# @wydolni/agents

Zespół agentów zaplecza: zwiadowca newsów, badacz metod, analityk butów, kronikarz wyników,
redaktor i kontroler. Role, zasady, rytm i procedura tygodniowa są w repozytorium wewnętrznym `mrapp-pl/wydolni-wewnetrzne`.

Twarde zasady: agent zbiera fakty i linki, tekst pisze sam; żadnych przedruków ani cudzych zdjęć;
dane ze Stravy nigdy nie trafiają do agentów; budżet fail-closed; publikacja wyłącznie po akceptacji
w panelu admina. Wzorzec wpisu: analiza prawna w repozytorium wewnętrznym `mrapp-pl/wydolni-wewnetrzne`.

## Faza 1 (0 zł): Claude Code + skrypty deterministyczne

Bez klucza API i bez bazy. Treści to pliki w repo (później migracja do tabeli `posts`):

| Katalog | Co | W gicie |
|---|---|---|
| `content/blog/*.md` | opublikowane wpisy (status `published`, `reviewed_by`, `reviewed_at`) | tak |
| `content/drafts/*.md` | szkice do akceptacji (`draft` / `rejected` + `rejection_note`) | nie w repo publicznym (`.gitignore`) |
| `content/inbox/<od>_<do>.json` | metadane od zwiadowcy + notatki agenta (`note`) | nie w repo publicznym (`.gitignore`) |
| `content/.cache/fingerprints/*.json` | odciski źródeł: posortowane skróty FNV-1a 5-gramów słów — bez tekstu | nie |

Frontmatter (schemat: `src/content.ts`): `title`, `slug`, `date`, `author`, `summary`, `sources[]` (`name`, `url`,
`accessed`), `ai_assisted: true`, `reviewed_by`, `reviewed_at`, `status`, opcjonalnie `tags`, `rejection_note`, `rejected_at`.

## Komendy

```bash
pnpm --filter @wydolni/agents scout                       # poprzedni tydzień pon–niedz. (Europe/Warsaw)
pnpm --filter @wydolni/agents scout --since 2026-10-26 --until 2026-11-01 [--only bieganie-pl] [--dry-run]
pnpm --filter @wydolni/agents check <slug | plik.md> [--fetch] [--refresh] [--json]
pnpm --filter @wydolni/agents test
```

- **scout** — kanały RSS z `sources.json` (`fetch: "rss"`). Przed pobraniem: `robots.txt` dla `WydolniBot` i blokady
  botów AI (`ClaudeBot`, `anthropic-ai`, `GPTBot`, `CCBot`, `Google-Extended`…) traktowane jako zastrzeżenie TDM
  (art. 26³ pr. aut.), `/.well-known/tdmrep.json`, nagłówek i meta `tdm-reservation`. Zapisuje tytuł źródła (tylko jako
  tekst linku), adres, datę; opis z kanału zostaje w pamięci i trafia na dysk wyłącznie jako odcisk n-gramów.
- **check** — bramki deterministyczne (`src/check.ts`, progi w `src/rules.ts`); kod wyjścia 1 przy błędach.
  `--fetch` dociąga odciski brakujących źródeł (te same reguły robots/TDM).

| Bramka | Błąd, gdy… |
|---|---|
| Wymagane pola frontmatter | schemat nie przechodzi (ostrzeżenie: summary > 160 zn., tytuł > 70 zn.) |
| Etykieta AI | `ai_assisted` ≠ `true` (strona sama dopisuje „Przygotowane z pomocą AI, sprawdzone przez redakcję”) |
| Linki i nazwy źródeł | link bez wpisu w `sources`, bez nazwy źródła w tekście linku/punktu, sekcja newsa bez „**Źródła:**”, punkt listy bez linku (ostrzeżenie: < 2 źródła w sekcji) |
| Cytaty ≤ 15 słów | dłuższy cytat w „…”, "…" albo bloku `>` (teksty linków się nie liczą) |
| Brak cudzych obrazów | obraz spoza własnych domen, znacznik `<img>` |
| Słowa zakazane (medyczne) | „leczy”, „zapobiega kontuzjom”, „detoks”, „spala tłuszcz”, dawkowanie leków… |
| Podobieństwo do źródeł | ≥ 25 % wspólnych 5-gramów sekcji ze źródłem albo ≥ 12 słów z rzędu (ostrzeżenie od 12 % / 9 słów, brak odcisku) |
| Własne tytuły | tytuł lub śródtytuł ≥ 60 % podobny (Jaccard słów) do tytułu źródła |
| Bez lustra portali | (ostrzeżenia) > 3 linki do jednego portalu, sekcja oparta tylko na portalach |

## Kod

Czyste moduły (web i CLI): `content`, `check`, `markdown`, `fingerprint`, `robots`, `feed`, `html`, `date`, `rules`.
Serwerowe (node:fs / sieć): `repo` (pliki treści), `sources`, `http` (uprzejme pobieranie), `scout`.
Web importuje przez ścieżki, np. `@wydolni/agents/repo`, `@wydolni/agents/check`.

`date.ts` (`warsawDate`, `formatPolishDate`) to tymczasowy helper daty dnia — do przeniesienia do `@wydolni/core`,
gdy pojawi się tam wspólny helper strefy Europe/Warsaw.
