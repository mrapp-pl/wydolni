# How to contribute to Wydolni

Wydolni is free and will stay free, and it grows together with its users: your reports, votes and feedback come
before our own ideas. This file describes how it works **today**. The app itself is in Polish; you can write
issues in Polish or English.

> By contributing you agree that your contribution is licensed under the [AGPL-3.0-or-later](LICENSE) with the
> additional permissions in [`NOTICE.md`](NOTICE.md) — the same terms as the rest of the project.

## Report a bug or an idea
1. Check whether someone has already reported the same thing (the “Issues” tab).
2. Describe the **effect for the runner**: what you wanted to do, what happened, what you expected.
   For a bug add the page or screen, device and browser.
3. Do not paste passwords, tokens, e-mail addresses or health data — yours or anyone else’s.
4. A new issue gets the label `idea` (idea) or `bug` (bug). After triage it becomes `ready`
   (ready to work on) or, when it touches data, law or money, `owner-decision` (the owner decides).

## Run the project
Requirements: Node ≥ 22 and pnpm 10. No secrets are needed — without environment variables the app runs in local mode.

```bash
pnpm install
pnpm dev:web      # http://localhost:3000
pnpm dev:mobile   # Expo
```

Directory map: [`ARCHITECTURE.md`](ARCHITECTURE.md).

## Contribute content by pull request
Most of the public content is plain data, so a small PR is often enough. Each row names the file to edit and the test
that validates it; run `pnpm test` before you push (a failing test message tells you what to fix). Texts users see
are in Polish; do not add personal data, contact details or copied third-party text. Guide, glossary, goal-pace (`/tempo/<slug>`) and pace-table (`/tabela-tempa/<slug>`) pages also show an
"Edytuj na GitHubie" link at the bottom that opens the source file in the GitHub editor (mapping: `apps/web/src/lib/content-source.ts`).

| Content | Edit | Validated by | Example |
|---|---|---|---|
| Glossary term | `packages/core/src/glossary.ts` (`GLOSSARY`, keep alphabetical order) | `packages/core/src/glossary.test.ts` | `{ term: "…", definition: "…", href: "/kalkulatory/…", linkLabel: "…" }` — own words, no health advice, link to an existing page |
| `/tempo` goal page | `TARGET_DEFS` in `packages/core/src/race-targets.ts` and the Polish texts under `calc.targets.items.<slug>` in `packages/ui-tokens/src/i18n/pl-calc-content.ts` | `packages/core/src/race-targets.test.ts`, `apps/web/src/app/tempo-targets-content.test.ts` | `{ slug: "maraton-4-15", distance: "marathon", targetSeconds: hms(4, 15) }` plus title, description, name, lead and three FAQ pairs |
| Pace table distance | `PACE_TABLE_DISTANCES` in `packages/core/src/pace-table.ts` and `calc.paceTable.items.<slug>` in `pl-calc-content.ts` | `packages/core/src/pace-table.test.ts`, `apps/web/src/app/(public)/tabela-tempa/page.test.tsx` | `{ slug: "13-km", distanceKm: 13, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) }` |
| City page | one `content/miasta/<slug>.json` file, see [`content/miasta/README.md`](content/miasta/README.md) | `packages/core/src/city-pages.test.ts` | own text, 3–8 places, official https home pages as sources; optional `features` per place from a closed list (`lit`, `flat`, `traffic-free`, `stroller`, `dog-friendly`, `unpaved`; facts only, no ratings); unknown fields are rejected; the page, sitemap and `/kalkulatory` list pick it up without code changes; no JSON by hand: the form at `/pomoz/dodaj-miasto` builds and validates the file in the browser |
| Race in the catalog | one `content/starty/<id>.json` file, see [`content/starty/README.md`](content/starty/README.md) | `packages/core/src/race-catalog.test.ts` | `sourceUrl` is the organizer's own page (no JSON by hand: the form at `/pomoz/dodaj-start` builds and validates the file in the browser), `checkedAt` is the day you compared the data; data older than 90 days fails `race-catalog.test.ts` for upcoming races, so refresh it or remove the file |
| Recurring run | one `content/cykliczne/<id>.json` file, see [`content/cykliczne/README.md`](content/cykliczne/README.md) | `apps/web/src/lib/recurring-runs-files.test.ts` | source is the organizer's own https page, `checkedAt` is the day you compared the data (older than 90 days is hidden); public facts only, no personal or contact data |
| Running track | one `content/bieznie/<city-slug>/<id>.json` file, see [`content/bieznie/README.md`](content/bieznie/README.md) | `apps/web/src/lib/track-files.test.ts` | source is the official https homepage of the facility; facts only (lap length, surface, access), no ratings, prices, opening hours or personal data |
| Guide | a folder under `apps/web/src/app/(public)/poradniki/`, Polish texts in `packages/ui-tokens/src/i18n/pl-guides.ts`, plus the guides index and `apps/web/src/app/sitemap.ts` | the guide's own `page.test.tsx` and `poradniki/page.test.tsx` (index lists every folder) | copy the closest existing guide and its test |
| Running route | `content/trasy/` — **not open for contributions yet**, see [`content/trasy/README.md`](content/trasy/README.md) | — | wait for the announcement; do not open route PRs yet |

New pages must also appear in the sitemap; the sitemap tests tell you when one is missing. Not sure where something
belongs? Open an issue with the `idea` template and describe the page you have in mind.

### Writing content
Applies to every Polish text users see (guides, glossary, city pages, goal pages):
- **Tone:** calm, friendly, plain Polish; address the reader as "ty". No hype, no guilt, no comparing people to each other.
- **Descriptive, not prescriptive:** say what a pace, zone or table means, not what a given person must do. No medical,
  dietary or injury advice, no promises of results. Where health is touched, add a short disclaimer and a source.
- **Own words:** never paste text from other sites, books or race pages; facts only, rewritten, with the source named.
- **Numbers come from `@wydolni/core`:** compute paces, times, zones and calories with the existing helpers (and write
  tests); never calculate by hand or let a text invent a figure.
- **Format:** decimal comma (`5,5 km`), units with a space, pace as `m:ss /km`, times through the core helpers (never "4:60").
- **Sources:** link only to the official page of the organizer, city, institution or paper; no personal data.

## Your first contribution (30 minutes)
Spotted a typo on the live site? Guides, the glossary, plans, city pages, race pages, goal-pace pages and pace tables have an “Edytuj na GitHubie”
link in the footer that opens the file holding the page text (the map is `apps/web/src/lib/content-source.ts`).
A first pull request does not need to touch the app logic. Fork the repository, create a branch, make one of these
changes, run `pnpm test` and open a PR that says “Closes #N” (or describe the change if there is no issue yet).
Texts users see are in Polish; do not add personal data or copied third-party text.

1. **A glossary term** — add one entry to `GLOSSARY` in `packages/core/src/glossary.ts`, keeping the list alphabetical.
   Example: `{ term: "Opaska tempa", aliases: ["pace band"], definition: "…", href: "/narzedzia/tabliczka-tempa", linkLabel: "Tabliczka tempa" }`.
   Validated by `packages/core/src/glossary.test.ts` (order, unique slugs, description length) and
   `apps/web/src/components/calc/glossary-links.test.ts` (the link must lead to an existing page). Write the definition in your own
   words, descriptive only, with no health advice.
2. **A race** — add one file `content/starty/<id>.json` (file name = `id`), copied from the example in
   [`content/starty/README.md`](content/starty/README.md). The source is the organizer's own page (`sourceUrl`); `checkedAt` is the day you compared the data.
   Validated by `packages/core/src/race-catalog.test.ts`.
3. **A recurring run or a track** — add one file `content/cykliczne/<id>.json` or `content/bieznie/<city-slug>/<id>.json`,
   copied from the example in the README of that folder; the source is the official https page only.
   Validated by `apps/web/src/lib/recurring-runs-files.test.ts` and `apps/web/src/lib/track-files.test.ts`.
4. **A content fix** — correct a typo or an unclear sentence in the Polish texts in `packages/ui-tokens/src/i18n/`
   (`pl-guides.ts` for guides, `pl-calc-content.ts` for calculators and tables). Search for a phrase from the page to find the line.
   Example: change one sentence in a guide FAQ. The page and text tests (for example `apps/web/src/app/tempo-targets-content.test.ts`) fail if a title gets too long or a key disappears.

Stuck? Open the pull request anyway as a draft and say where; a maintainer will help.

### Labels
| Label | Meaning |
|---|---|
| `idea` / `bug` | an idea to assess / a bug in the app |
| `ready` | assessed, low risk, free to take |
| `in-progress` | someone is working on it |
| `owner-decision` | needs a decision of the owner (data, law, money); not taken by agents |
| `seo`, `community`, `promotion` | area: search pages and tools, community features, free promotion |
| `ux`, `accessibility`, `tests` | area: interface polish, barriers for people with disabilities, tests |

## Rules for changes
- **One theme = one PR** (one or a few related changes, usually up to ~600 lines) that links the issues it closes (“Closes #N”).
- Branch from the current `main`; commits follow Conventional Commits, in English. PR descriptions are in English.
- Everything users of www.wydolni.pl see (UI strings, articles, SEO pages, emails, in-app legal pages) stays in Polish;
  code, identifiers, documentation and everything on GitHub are in English.
- TypeScript strict, no `any`; external data is validated with Zod.
- Domain logic (paces, zones, predictions) lives only in `packages/core`, always with Vitest tests.
  Apps call it and never compute anything on their own.
- A visual change comes with screenshots in light mode, dark mode and on a phone.

## Before you open a PR
```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm --filter @wydolni/web build
```

## Review and merging
Low-risk changes (fixes, tests, accessibility, SEO, documentation, features that collect no new personal data)
are merged after green checks and review. These always go to the **owner**: health data and consents,
database migrations, legal documents, new providers, payments, opening registration and anything published on
behalf of Wydolni. The author of a PR does not merge it.

Pull requests from people outside the maintainer team (including all PRs from forks) are reviewed and merged
**by a human maintainer**. Our automated agents may comment on them, but never run their code or merge them.

## Data and security
- Secrets only in environment variables; the repository contains only `.env.example`.
- Health data is never public. Strava data never goes to AI or to other users.
- Found a vulnerability? Do not describe it in a public issue — use GitHub’s private vulnerability reporting
  (“Security” tab → “Report a vulnerability”).
