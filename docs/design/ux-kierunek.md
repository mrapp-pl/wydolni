
## 18. Review round (2026-12-04, afternoon)

**State:** Quality merged #812, #869, #879, #906, #917, #919 at 12:07 UTC; the bundle budget (#921, owner decision) still blocks eight PRs that fail only that step.

**Direction checks given (comments on the PRs):** #915 (theme switch in the footer) accepted and designated canonical; #922 (same issue #881, plus a phone-sheet placement and a different store file) — close or reduce after #915; #920 (result-first order on six calculators) accepted. #908 accepted earlier. #911, #912, #913 not re-reviewed (small, no new patterns).

Decisions added:
37. **One control, one place.** A global setting that already has a home (theme: footer) is not repeated in the phone menu sheet or the bottom bar; the sheet stays short (decision 27). Two PRs for one issue: the one with the `ux` label and the earlier review is canonical, the other is closed or reduced to what is missing. Claiming an issue (`ready` → `in-progress`) must happen before the branch is opened.
38. **Every `ux` PR carries a before/after height table at 390 px for each touched page**, not one example (decision 20 applies to authors too).
39. **Long articles get a table of contents** (issue #923): closed disclosure on phone (+ ≤ 56 px), sticky list from `lg`, built from the rendered headings. No per-guide data.

Merge order for `ux` PRs once the budget is resolved (#921): #915 → #911 → #912 → #913 → #920 → #908; #922 only if reduced. Then #871/#924, #845, #809 remainder, #923, #925 (panel home), #926 (QA matrix run), #548.
