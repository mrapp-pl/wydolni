# UX QA checklist for `ux` PRs

Direction: `docs/design/ux-kierunek.md` (app-first); content-page measurements: `docs/design/ux-kierunek-tresci-archiwum.md`. Run on a production build (`pnpm --filter @wydolni/web build`), not the dev server.

## 1. Measurement table (decisions 20 and 38)

```
VISUAL_SET=1 pnpm --filter @wydolni/web e2e visual-measure
```

Prints a markdown table for the pages of ux-kierunek-tresci-archiwum.md section 15, two guides and the five featured calculators:
page height at 390 px and 320 px, links in `<main>` (DOM count, includes collapsed groups), links or buttons under 32 px high,
horizontal overflow. Run it on `main` and on the PR branch and paste both tables (before/after) into the PR body.
Opt-in, not part of default CI; the test fails on any non-200 page or any horizontal overflow at 320 or 390 px.

## 2. Screenshot set

```
VISUAL_SET=1 pnpm --filter @wydolni/web e2e screenshot-set
```

Writes light / dark / 390 px / 390 px dark screenshots to `apps/web/test-results/visual-set/` (ignored by git):
home, phone menu sheet, six hubs, `/app/kalkulatory`, a guide, a calculator, footer. Attach before/after to the PR; do not commit them.

## 3. Panel screens with data (logged-in state, decision 73)

```
VISUAL_SET=1 pnpm --filter @wydolni/web e2e panel-seeded
```

A fresh browser only shows the first-run card on `/app`. `apps/web/e2e/fixtures/panel-seed.ts` builds three weeks of
invented sample data (plan, runs, meals, water, weight, sleep, steps, a habit, consents for health and nutrition data)
with the real data-layer repos and writes it into the test browser's localStorage before the page loads — local mode,
no account, no secrets, no Supabase. The spec writes light / dark / 390 / 320 px / desktop screenshots of `/app`,
`/app/plan`, `/app/tydzien`, `/app/zywienie`, `/app/dziennik`, `/app/trendy` and `/app/cele` to
`apps/web/test-results/panel-seeded/` and prints the baseline table below. Use `seedPanel(page)` in any panel e2e test
that needs data. One smoke test (seeded home shows *Dziś*, not the first-run card) runs in every default `e2e` run.

Baseline at 390 px (seeded, `main` on 2026-12-15; "cards" = top-level `Card` surfaces, goal tiles count one each;
"actions" = links, buttons, summaries and fields in `<main>`):

| Screen (seeded) | Height 390 px | Cards above fold / total | Actions above fold | Targets < 44 px | Overflow 390 | Overflow 320 |
|---|---|---|---|---|---|---|
| `/app` | 4254 | 7 / 15 | 12 | 2 | ok | ok |
| `/app/plan` | 1487 | 4 / 4 | 24 | 0 | ok | ok |
| `/app/tydzien` | 902 | 0 / 0 | 10 | 0 | ok | ok |
| `/app/zywienie` | 3957 | 1 / 11 | 14 | 1 | ok | ok |
| `/app/dziennik` | 2297 | 3 / 6 | 8 | 1 | ok | ok |
| `/app/trendy` | 5224 | 4 / 19 | 5 | 0 | ok | ok |
| `/app/cele` | 1455 | 2 / 3 | 6 | 0 | ok | ok |

Stage A/B panel PRs paste the same table for the screens they touch (before/after).

## 4. Manual checks

- Tap targets of at least 44 px for primary actions; focus ring visible; pressed state on touch.
- No second accent action on a calculator screen; one pinned bar at a time on phones (decisions 30, 35).
- 320 px reflow, light and dark contrast of states (hover, disabled, selected).
- Every failure becomes a small issue labelled `ux` + `bug`, batched per theme and listing the affected pages.
