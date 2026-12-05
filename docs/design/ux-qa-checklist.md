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

## 3. Manual checks

- Tap targets of at least 44 px for primary actions; focus ring visible; pressed state on touch.
- No second accent action on a calculator screen; one pinned bar at a time on phones (decisions 30, 35).
- 320 px reflow, light and dark contrast of states (hover, disabled, selected).
- Every failure becomes a small issue labelled `ux` + `bug`, batched per theme and listing the affected pages.
