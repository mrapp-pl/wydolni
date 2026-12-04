
## 15. Status and review round (2026-12-04, morning)

**Reviewed (direction checks on the PRs):** #817 `/slownik` letter groups — accepted (32.5k → 3.3k px at 390 px); #819 `/narzedzia` goal-first — accepted with conditions
(restore the `tools.test.ts` guards, plural helper for the count, rebase); #813 mobile `BigNumber`/`Stat` + `RouteLine` on hub headers — accepted; #812 home sentence hero — **rework**
(adds 328 px; decision 19 requires replacing, not adding).

Decisions added:
21. **A guard test is never deleted by a restyle PR.** A redesign may change a test's subject, but the invariants (every page listed, every item has copy, every item in exactly one group) stay; the Lead rejects a PR that drops them.
22. **Hero compensation rule.** A new block above the fold on the home page must remove or merge an existing block of at least the same height (lead paragraph, duplicate button, secondary row). Measured on a production build of `main` before and after, not estimated.
23. **Motif is judged on the QA matrix, not by size.** `RouteLine` stays one thin line per hub header (decision 13); no enlarging or extra placements until the QA lane's filled screenshot set exists.
24. **Collapsed groups must stay printable** where the page was printable before (glossary, plans, tools); print opens every group (issue #821).

Open queue (order): #819 conditions → #817 merge → #813 merge → #812 rework → #809 `/katalog` + `/tempo` → #821 glossary print → #569 footer → #548 panel alignment (last). QA lane: #547 filled-result and hub screenshot matrix outside the repo.
Measurement line for the next merges (decision 20): `/slownik`, `/narzedzia`, `/` at 390 px — to be recorded here by the Lead after merge.
