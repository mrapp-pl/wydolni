> **Archive (5 Dec 2026).** Content-page direction rounds 1–28 (hubs, article/tool templates, public IA, decisions 1–67). Still binding where it describes shipped components; superseded as the team focus by `ux-kierunek.md` (app-first, owner direction #1130).

# UX direction — calm, lifestyle-running Wydolni

Owner of this document: UX Lead (team set up by the owner on 2026-12-02). Companion to `IDENTYFIKACJA.md`
(colours, Figtree, radii). Issues and PRs of the UX team carry the label `ux`. A new idea that is not covered here goes to
the UX Lead on the team board (#9) first.

## 0. Hard constraints (from the owner)

- **Colours stay.** Token values in `packages/ui-tokens` are not changed; WCAG AA is guarded by tests. **Figtree stays.**
- **No feature or page is removed, no URL changes** (SEO). We reorganise: hubs, grouping, order, "less on screen, more under a disclosure".
  A URL change is allowed only with a 308 redirect and a note in the PR.
- **No new npm dependencies** (owner decision).
- User-visible text stays Polish, through the translation files; this document and everything on GitHub is English.
- Every visual PR shows screenshots: light, dark, phone (390 px), before and after. No accessibility regressions
  (focus, 44 px touch targets on coarse pointers, screen readers, 320 px reflow).

## 1. Audit (2026-12-02, local build, 1280 px light/dark and 390 px)

Measured with Playwright on the running app (`main`), full-page height and counts of links inside `<main>`:

| Page | Height desktop / phone | Links in `<main>` | Finding |
|---|---|---|---|
| `/` | 1.4k / 2.2k px | 10 | Bare: hero, then 4 "start here" cards, then 3 section cards. No guides, tools, plans or races surfaced. Footer is taller than the content on phone. |
| `/kalkulatory` | 6.5k / **13.2k px** | **256** | Flat wall of ~75 identical rows plus 5 "quick start" cards, search box *below* the cards, then separate link blocks (tempo targets, pace tables, city pages, tools, trail, January block). Not grouped by task. |
| `/poradniki` | 5.3k / 7.5k px | 40 | 33 guides in one undifferentiated column (no categories, no thumbnails, no filter, no search); card content is a title plus a 2-line SEO description. Right half of the desktop screen is empty. |
| `/narzedzia` | 3.6k / 4.4k | 21 | 18 tools as H2 sections; duplicates what `/kalkulatory` already lists under "Tools". |
| `/slownik` | 19.8k / **23.5k px** | 261 | Single endless list; no A–Z jump bar, no search. |
| `/tempo` | 8k / 11k | 208 | Link directory without grouping or lead-in. |
| `/katalog` | 5.9k / 7.1k | 71 | Long list; no filter by goal/level. |
| `/starty`, `/blog` | ~1k | 2–3 | Empty or nearly empty hubs (catalogue empty); still in the main menu. |
| Articles (`/poradniki/*`) | 2.9–3.3k | 11–12 | One column, no table of contents, no breadcrumbs, 9 "tools/links" at the end in a flat list. |
| Footer (all pages) | — | ~25 | Five rows of ad-hoc links (main menu repeated, "more" row, legal row, 4 underlined links, feedback block, roadmap link). Visually noisy, no grouping, inconsistent link styles (plain vs underlined). |

Cross-cutting problems:

1. **Information architecture.** Main menu has 5 items (Kalkulatory, Tempo, Plany, Katalog, Blog), but **Poradniki (33 pages), Narzędzia (18), Starty, Słownik are not in it** — they are reachable only through other pages or the footer. "Tempo" and "Kalkulatory" overlap, "Katalog jednostek" is a niche item given main-menu weight, Blog is almost empty.
2. **Duplication.** The same links appear in menu + footer + hub + "see also" blocks; tools are listed on `/kalkulatory`, `/narzedzia` and the home page.
3. **No hierarchy of content.** Every item is a same-weight white card or row; nothing says "start here", "popular", "new". Lists of 30–260 links without categories or search.
4. **Inconsistent page chrome.** Hub headers use `PageHeader` (24 px title + 14 px lead) on some pages, an H1 at 24/32 px on the home page, different lead sizes (`text-sm` vs `text-lg`); cards vary (`Card`, bare `Link` boxes, rows); spacing between blocks is set per page.
5. **Phone.** No bottom navigation on the public site (hamburger only); 40 tap targets on `/poradniki` are under 32 px high on desktop emulation; extremely long pages (13k–23k px) with no way to jump or search; search lives only on `/kalkulatory` and `/szukaj`.
6. **Articles** have no outline, no breadcrumbs (JSON-LD only), and end in a flat link list instead of one clear "next step".

## 2. Research — patterns we adopt (no brands or artwork copied)

- **Bottom tab bar on phone: 3–5 destinations with labels**, a "More" tab for the rest (Smashing Magazine, UX Planet, AppMySite guides on tab-bar design). The panel already follows this; the public site does not.
- **Match navigation to the user's phase** (plan → do → review) rather than to our feature list (running-app screen reviews). For the public site: *learn → calculate → plan → race*.
- **Progressive disclosure:** short summary first, details on demand; break long flows into small steps (UXPin; already a Wydolni "kokpit" rule).
- **Articles:** 50–70 characters per line (we already cap at `prose` 680 px); a table of contents for long pieces, non-sticky inside the article so it does not compete with global navigation (NN/g); related content *outside* the reading column or after the article; **one call to action right after the body** (editorial UX guidance).
- **Hubs as curated entry points:** categories, "start here" row, popular items, search always at hand — instead of one alphabetical list.

Sources: <https://uxplanet.org/bottom-tab-bar-navigation-design-best-practices-48d46a3b0c36>,
<https://smashingmagazine.com/2016/11/the-golden-rules-of-mobile-navigation-design>,
<https://blog.appmysite.com/bottom-navigation-bar-in-mobile-apps-heres-all-you-need-to-know/>,
<https://screensdesign.com/articles/running-app-screen-design-examples/>,
<https://www.uxpin.com/studio/blog/mobile-app-design-examples>,
<https://nngroup.com/articles/table-of-contents>, <https://nngroup.com/articles/formatting-long-form-content>,
<https://medium.com/james-johnson/ux-for-editorial-design-on-the-web-7e9192df20ef>,
<https://www.tiny.cloud/resources/content-design-guide/>.

## 3. Principles

1. **One screen, one job.** Each page has a single primary action and at most one "start here" block.
2. **Fewer links, grouped.** A list longer than ~12 items gets categories, search or a "show all" disclosure. Nothing is deleted — it moves under a disclosure or onto a hub.
3. **Hubs lead, pages follow.** Every content type has one hub; pages link back to it (breadcrumb) and forward to **one** next step.
4. **Calm over dense** on public pages (lifestyle feel); the panel stays "kokpit" (dense, numbers first).
5. **Show the result before the explanation** (tools); methodology, sources and FAQ under disclosures.
6. **Same thing looks the same.** Use shared components (below); no page-local card or header styles.

## 4. Layout foundation (tokens, no new values)

- **Grid:** `max-w-content` (1120) container, 16 px gutter on phone (`px-4`), 24 px from `sm`. 12-col thinking, expressed as: 1 column phone, 2 columns `sm`, 3 columns `wide` (900) for cards; articles single column `prose` (680) with an optional 2-column layout (prose + aside, aside ≥ `wide`).
- **Spacing scale** (`space`: 4/8/12/16/24/32/48): inside a card 16 (20 from `sm`); between items in a list/grid 12; between blocks on a page **24** (`gap-6`); between a page header and the first block 24; major sections on the home page 48. No other gaps.
- **Type scale** (existing 12/14/15/18/24/32): page H1 = `xl` 24 bold (home hero `xxl` 32 from `sm`); section H2 = `lg` 18 semibold; card title = `md` 15–`lg` semibold; body `md` 15; lead = `md` muted (not `lg`); meta/labels `sm` 14 / `xs` 12. Hierarchy by weight and `muted`, not by extra sizes.
- **Radii/lines:** as in `IDENTYFIKACJA.md` (cards 14, controls 8, pills). Flat, one hairline, no shadows.

## 5. Page templates

### 5.1 Hub (`/poradniki`, `/kalkulatory`, `/narzedzia`, `/plany`, `/starty`, `/slownik`, `/tempo`, `/katalog`, `/blog`)
`HubHeader` (H1 + one-line lead + **search field** when the list is > 12) → **"Start here"** row (3–4 featured cards, curated list in code) →
**category chips** (filter or anchors; every category is also a section with an H2 so the full list stays in the HTML for SEO) →
**card grid** (thumbnail-or-icon, title, one-line description, meta such as reading time or type) → secondary links under a disclosure ("Więcej").
Long lists (> ~12 in a category) show the first 6–8 with a "Pokaż wszystkie (N)" disclosure — all links remain in the DOM (use `<details>`, not conditional rendering).
Glossary: A–Z jump bar + search. Pace/city/target link directories: grouped by distance with a lead-in.

### 5.2 Article (guides, blog, plan pages)
Breadcrumb → H1 → meta line (updated date, reading time) → **short summary / "in short" box** → body at `prose` width →
(≥ 3 H2: **in-page outline**, non-sticky on phone as a collapsed disclosure, sticky aside on `wide`) → inline tool callouts (one card, max 2 per article) →
FAQ under disclosures → **one "next step" card** (the single best action: a tool, plan or next guide, chosen per article) →
"Related" (max 3 cards) → "Edit this page / report" link. The 9-link flat list at the end of guides becomes the "next step" card + 3 related.

### 5.3 Tool (calculators, `/narzedzia/*`)
Breadcrumb → H1 + one-line lead → **tool first** (inputs and result above the fold on phone) → "How we calculate it" and sources under disclosures →
FAQ under disclosures → "Next step" card (`ToolNextSteps` already exists — keep, restyle) → neighbouring tools in a horizontal strip (`CalcTabs` pattern), not a 90-link block.

### 5.4 Panel (`/app/*`)
Keep the "kokpit" rules from `IDENTYFIKACJA.md`. Alignment plus design of new panel screens (decision 46): same `PageHeader`, same card and spacing scale, bottom tabs ≤ 5 with labels (already), "Więcej" grouped as the side menu. New panel features are designed on these parts, not beside them.

## 6. Information architecture

**Main menu (public, 5 items; hard cap 6):**

| Slot | Label (PL) | Hub URL (unchanged) | Contains |
|---|---|---|---|
| 1 | Poradniki | `/poradniki` | guides + blog + glossary (glossary as a hub section and search) |
| 2 | Kalkulatory | `/kalkulatory` | calculators, pace tables (`/tempo`, `/tabela-tempa`), conversion table, catalogue of units as a section |
| 3 | Plany | `/plany` | plans, `/plan-na-cel`, `/postanowienie`, challenge pages |
| 4 | Narzędzia | `/narzedzia` | printable/sharable tools (karta startu, marszobieg, trening grupowy …) |
| 5 | Starty | `/starty` | race calendar, `/trasy` |
| — | (right) Zaloguj się · Otwórz panel | | |

- `Tempo` and `Katalog jednostek` leave the top level; their pages stay at the same URLs and are surfaced as hub sections ("Tabele tempa", "Katalog jednostek") and via search. `Blog` moves under Poradniki (hub section "Artykuły") **until it has content**; `/blog` stays reachable.
- **Phone:** hamburger replaced by a **bottom bar of 4 items + "Więcej"**: Poradniki, Kalkulatory, Plany, Narzędzia, Więcej (Starty, Słownik, Zaloguj, Otwórz panel, Roadmapa, Pomoc). Public pages only; the panel keeps its own bar. Search icon in the top bar on every page (opens `/szukaj` or an inline field).
- **Breadcrumbs** on every page below a hub (visual + existing JSON-LD): `Wydolni › Poradniki › <title>`.
- **Footer (calm, 3 columns on desktop, accordions on phone):** *Odkrywaj* (the five hubs + Słownik, Tempo, Katalog), *O Wydolni* (Co weszło od was, Mapa rozwoju, Dla klubów, Odznaka, Kanał RSS, Pomóż), *Prawne* (Regulamin, Prywatność, Zasady społeczności, Zastrzeżenia) + one line of feedback links + one-line disclaimer + copyright. One link style (plain `muted`, underline on hover).
- **Home:** hero (one primary + one secondary action) → "Start here" (4 task cards, as today) → five hub cards with an icon and one line → "Today's pick" row (latest guide / popular calculator, curated) → install card only when relevant.

## 7. Component patterns (to build in the design system lane)

All in `apps/web/src/components/ui`, tokens only, covered by tests, light/dark/phone screenshots in the PR:
`HubHeader`, `SectionHeading`, `ContentCard` (variants: icon, thumbnail, compact row), `CardGrid`, `CategoryChips`,
`SearchField` (filter-in-page, progressive enhancement), `Disclosure` (`<details>` styled; 44 px summary), `Breadcrumbs`,
`ArticleLayout` (+ `Outline`, `InShort`, `NextStepCard`, `RelatedCards`), `ToolLayout` (+ `ToolSection` disclosures), `BottomNav` (public), `SiteFooter` v2.
Rules: a card is one link (whole card clickable, `CARD_LINK` pattern), no nested cards, one primary button per screen, focus ring always visible, summary rows ≥ 44 px on coarse pointers.

## 8. What we show at once vs under a disclosure

| Always visible | Under a disclosure ("Więcej" / `<details>`) |
|---|---|
| H1, one-line lead, primary action | Methodology, formulas, sources |
| Result of a tool | FAQ, "limitations", long explanations |
| "Start here" (3–4) + categories | Items beyond the first 6–8 of a category ("Pokaż wszystkie (N)") |
| One "next step" | Related lists, rarely used links, city/target page directories |
| Breadcrumb, search | Footer groups on phone |

## 9. Rollout plan (stages; each stage = few, bigger PRs)

1. **Foundations (System projektowy):** spacing/type rules as documented helpers, `PageHeader` v2 (`HubHeader`), `ContentCard`, `CardGrid`, `Disclosure`, `Breadcrumbs`, `SearchField`, `CategoryChips`; one test that guards the scale (no ad-hoc gaps in page templates). Blocks everything below.
2. **Navigation (Architektura informacji):** main menu per §6, public bottom bar on phone, footer v2, header search; home page restructure. `navigation.ts` stays the single source.
3. **Hubs:** `/poradniki` (categories, start here, search), `/kalkulatory` (groups, search first, one directory block), `/narzedzia`, `/plany`, `/slownik` (A–Z), `/tempo` + `/katalog` (grouped), `/starty` + `/blog` (honest empty states).
4. **Content pages:** `ArticleLayout` rolled out to all guides in batches (one PR per ~8 guides: breadcrumb, in short, outline, next step, related) — content text unchanged.
5. **Tools and phone:** `ToolLayout` on calculators and `/narzedzia/*`, result above the fold at 390 px, 320 px reflow check, tap targets.
6. **Visual QA (Tester wizualny):** screenshot matrix (light/dark/390) for every touched page in the PR; regression list; a11y pass (focus order, landmarks, 44 px).
7. **Panel alignment** (low priority, after 2–6).

Success looks like: `/kalkulatory` ≤ ~3 screens on phone before "show all", `/poradniki` has categories and search, every public page is reachable in ≤ 2 taps from the bottom bar, footer ≤ 40 % of today's height on phone.

## 10. Lanes and issue map

Roles: **Architektura informacji** (A), **System projektowy** (S), **Strony treści** (C), **Narzędzia i telefon** (T), **Tester wizualny** (Q).
Order and dependencies live in the issues; S issues go first, A/C/T build on them, Q verifies each PR. Conflicting files: `navigation.ts`, `SiteHeader/Footer` belong to lane A only; hub pages to the lane that owns the issue; do not restyle the same page in two PRs at once.

## 11. Status and decisions (updated 2026-12-03, evening)

**Landed on `main`:** stage 1 foundations (#532–#534, #558); `/kalkulatory` and `/tempo` disclosures (#567, #568); `/narzedzia` by moment (#574);
main menu + header search + footer v2 (#562); `/poradniki` hub with start-here, search, chips (#666); glossary A–Z, `/plany`, empty hubs (#555);
`/trasy`, `/tempo`, `/katalog` hubs (#610, #690); site search for terms, plans, cities (#672).
**In review:** `ArticleLayout` on 50 guides (#565, rebased on `main` by the UX Lead: the merge had silently dropped the "See also" block on 19 guides, restored in `3266ddaf`; merge first), breadcrumbs on detail pages (#575), home restructure (#579), public bottom bar + last phone footer spacing (#770, replaces the auto-closed #605 and #735), `/kalkulatory` task categories (#578).
**Still open in the queue:** `ToolLayout` (#546), QA matrix (#547), panel alignment (#548), curated next steps (#570).
Merge order: #565 → #575 → #579 → #770 → #578. Three newer guides on `main` (`gdzie-biegac-nawierzchnie`, `jak-wolno-biegac`, `proba-czasowa-5-km`) still use the old header and need `ArticleLayout` — add to the next content PR.

Decisions added in this pass:
1. **No PNGs in the repository.** Screenshots are binaries in a public repo's history for good. PRs carry measurements (page height at 390 px, link counts) and a ticked checklist; the visual QA lane (#547) produces the light/dark/390 px matrix outside the repo.
2. **Collapsed by default only when a first-visit user still sees something useful.** If a hub has fewer than ~3 groups, the first group stays open (or the first 6–8 items show); full collapse waits for real categories.
3. **No disclosure state that changes after hydration.** Render the intended default state on the server (CSS for breakpoints) to avoid layout shift; the footer groups are the reference case.
4. **One UX PR per page at a time.** Stacked branches that repeat another PR's files are rebased on `main` after the first merges. Every UX PR carries the `ux` label.
5. **"Next step" is curated.** The first link of an old flat list is only a default; the top guides get an explicit choice (issue in the Content lane).
6. Footer on phone: v2 reaches ~42 % of the old height (305 px, accordion groups collapsed on the server); accepted, the last ~16 px are #569.
7. **A group has at most ~12 entries.** Longer groups are split by task or keep the first 8 with a nested "Pokaż wszystkie (N)" disclosure (all links stay in the DOM).
8. **The QA helper never lives in `scripts/`** (gated path): `apps/web/e2e/`, output git-ignored, checklist in `docs/design/ux-qa-checklist.md`.
9. **Home page height criterion relaxed.** The ≤ 1.6k px phone target of #538 is dropped: with five hub cards the home cannot meet it without removing "Start here". New criterion: on phone, home is **no taller than today (~2.2k px) once #562 has merged**. To get there the hub cards use the compact `row` variant (icon + title + one line) below `sm`, and the full card from `sm` up.
10. **Next-step blocks on tools are cards with a chip strip** (#585 is the reference): one bordered card, links as wrapping 44 px chips, hidden in print. Do not restyle it again per tool; the neighbouring-tools strip (`CalcTabs`) stays a separate element above it.
11. **Stacked PRs are retargeted to `main` before the base merges.** GitHub closes a PR (and it cannot be reopened) when its base branch is deleted; this happened to #605 and #735. Prefer cherry-picking onto `main` over stacking.
12. **A guide codemod must keep every prop the old page rendered.** After merging `main` into a mass-edit branch, run the guide-links test and diff `<RelatedContent` usage: a clean auto-merge can still drop content.

## 12. Concept round (owner feedback of 2026-12-03, issue #776) — supersedes §5.1 for hubs where they differ

Owner feedback: the UI looks generic; the calculators screen (panel pill strip, ~80 identical pills) is the symptom. Priority over other UX work: concepts first, then code. Three self-contained prototypes (HTML + our own SVG, token colours unchanged, light/dark via `prefers-color-scheme`, tool-first at 390 px) live in `docs/design/concepts/` — open them in a browser; each shows the calculators hub and the "Tempo, czas, dystans" screen:

| | Idea | Strength | Weakness |
|---|---|---|---|
| **A — Kokpit startu** (`a-kokpit-startu.html`) | Goal-first: five goal tiles (area-coloured icon, count), four featured cards with an **example result as a big number**, "recently used" row, everything else in goal disclosures with counts. Result-first tool screen with "next step" card. | Fits the cockpit rule "number before description"; scannable; matches the owner's brief 1:1. | Cards can become a template again if the big number is not real. |
| **B — Tor** (`b-tor.html`) | Five "lanes" (numbered track lanes) as one ruled list, route-profile line as footer; tool result shown as per-km split bars. | Very recognisable running motif, calm, few elements. | Lanes hide tool names (more taps); split bars suit only some tools. |
| **C — Magazyn** (`c-magazyn.html`) | **Try it in the headline**: "Biegnę [10] km w [50:00] — to 5:00 /km, a na maratonie 3:50", then a big numbered typographic index; tool screen as a sentence instead of a form. | Most original; value before navigation; editorial. | The hero calculator needs one real shared core call; index alone is text-heavy on desktop. |

**Decision: A as the structure, C's "sentence" hero as the home/hub opener, B's route-profile line as the recognisable motif** (one SVG component, used as a thin divider under results, hub headers and the article "in short" box; never decoration-only on every card).

Rules that follow (binding for `ux` PRs):
1. **Calculators hub (web `/kalkulatory`, panel `/app/kalkulatory`, mobile `wiecej/kalkulatory`)** = search → five goal tiles (Przed startem, Trening, Tempo i czas, Teren, Odżywianie i sprzęt) → 4–6 featured cards with a *computed* example result (via `@wydolni/core`, never hand-typed) → recently used / favourites (local only) → all tools grouped by goal in disclosures with counts. A strip of more than ~8 equal pills is forbidden; the panel pill strip (`CalcTabs`) becomes a "back to goal" breadcrumb plus 3 neighbouring tools.
2. **Big number first** on every tool: the result is the largest element (40–72 px, `tabular-nums`, weight 700), unit in `muted`, context line under it. Inputs follow; methodology under disclosures.
3. **Motif:** one `RouteLine` SVG component (elevation profile, tokens only, `aria-hidden`), plus the "pace rhythm" bars for featured cards. No stock photos, no external art.
4. **Whitespace:** blocks 24 px, hero 32–48 px above the fold on phone; at most one primary button per screen.
5. **Review bar:** a UX PR that only rearranges existing components without a new hierarchy (big number, goal grouping, motif) is rejected. PR bodies carry a "why this is better" note and a measurements table (page height at 390 px, number of links/pills above the fold) — screenshots stay out of the repo (decision 1); the QA lane produces the matrix.

Rollout of the concept (new issues, in this order): (1) `RouteLine` + `ResultHero` + `GoalTile` + featured `ToolCard` in the design system, (2) calculators hub on web and in the panel, (3) mobile calculators screen, (4) home hero with the sentence calculator, (5) `ResultHero` on the 10 most-used tools, (6) QA matrix includes the calculators hub (web, panel, mobile).

## 13. Status and next round (2026-12-03, late evening)

**Landed on `main` since §11:** `ArticleLayout` on all 60 guides (#565, #786), breadcrumbs on detail pages (#575), home hub cards (#579), public bottom bar (#770), concepts and status docs (#771, #777), guide inbound links (#787).
**In review:** #788 (goal-first calculators hub on web, panel and phone; includes the components of #778, so #778 is taken). Reviewed against §12: approved, with two follow-ups (see the PR comment).

Decisions added:
13. **`RouteLine` is not a card ornament.** One per hub header, one under a `ResultHero`, one in the "in short" box. A card grid where every card carries it is rejected (§12 rule 3).
14. **A number always has a unit or a label.** Featured cards and `ResultHero` never show a bare value; the unit lives in `muted` next to it.
15. **The goal-first pattern of §12 rule 1 is the template for every hub with > ~30 items** (guides 60, glossary, tempo, catalogue): search → 4–6 tiles → 4–6 featured cards → rest in disclosures with counts. It is applied to `/poradniki` next (issue "[UX/Content] /poradniki hub: apply the goal-first pattern"), because the merged hub still measures ~7.5k px at 390 px (UX-Architecture, 20:35 UTC) — the audit number did not move.
16. **Hub PRs go one at a time** after #788: components first (#788), then `/poradniki`, then `/slownik`, `/tempo`, `/katalog`. No PR may restyle `CalcSearch`/hub components while #788 is open.

Queue order for the next runs: #788 → #782 (`ResultHero` on ten tools) → #781 (home hero) → `/poradniki` goal-first → #783 (QA matrix incl. hubs). Panel alignment (#548) stays last.

## 14. Status and next round (2026-12-04, night)

**Landed on `main` since §13:** goal-first calculators hub (#788), hub guard test (#794), `BigNumber` result scale on ~50 tools (#796),
goal-first `/poradniki` (#802), related pages on calculators in 4 + 1 disclosure (#804), screenshot set (#799), multisport converter (#803).

**Measured on a production build of `main`, 390 px (page height / links in `<main>`):**

| Page | Before the UX work | Now | Verdict |
|---|---|---|---|
| `/kalkulatory` | 13.2k / 256 | 2.8k / 334 | done (all links stay in the DOM) |
| `/poradniki` | 7.5k / 40 | 3.1k / 75 | done |
| `/` | 2.2k | 2.3k | at the decision-9 limit, no further growth allowed |
| `/plany`, `/starty`, `/blog` | — | 1.9k, 1.2k, 1.0k | fine |
| `/narzedzia` | 4.4k | **4.6k** | still a text wall (#797) |
| `/tempo` | 11k | **5.1k** | grouped, still long |
| `/katalog` | 7.1k | **6.9k** | not touched yet |
| `/slownik` | 23.5k | **32.5k** | worst page of the site; no A–Z, no search |

**Review of #796 (direction check requested by Quality, merged afterwards):** accepted after the fact. 72 px is the upper bound of §12 rule 2
and only the headline value uses it; one `RouteLine` under the result matches decision 13. Open follow-up for the QA lane: a filled-result
screenshot set (light/dark/390) outside the repo, as decision 1 prescribes. `#778` and `#782` are covered by #788 and #796 and are closed.

Decisions added:
17. **Hub order from here:** `/slownik` (largest gain) → `/narzedzia` → `/katalog` and `/tempo`. One PR per hub; the pattern is §12 rule 1 / decision 15
    (search or A–Z first, 4–6 tiles or featured cards, rest in disclosures with counts, all links in the DOM).
18. **Repeated boilerplate leaves card text.** A sentence repeated on every card of a hub (for example the on-device note on `/narzedzia`) moves
    to the hub header once. Same rule for guide and glossary descriptions.
19. **Home stays at ≤ ~2.3k px at 390 px.** The sentence-calculator hero (#781) replaces the current hero block instead of adding to it.
20. **Merged `ux` PRs get a measurement line in the next status section** (height and links at 390 px), so regressions such as the `/slownik` growth are visible.

Queue order for the next runs: `/slownik` → `/narzedzia` → home hero (#781) → `/katalog` + `/tempo` → footer measurement (#569) → panel alignment (#548).

## 15. Status and review round (2026-12-04, morning)

**Landed on `main` since §14:** `/slownik` letter groups (#817, 32.5k → 3.3k px), `/narzedzia` goal-first (#819), mobile `BigNumber`/`Stat` + `RouteLine` on hub headers (#813),
`/tempo` first 8 rows + nested show-all (#820), guard tests for glossary and calculator links (#824, #826, #833), glossary print (#836, in review).
**Direction checks given:** #817, #819, #813, #825 (`/katalog`), #827 (`PanelPage`), #831 (`ArticleLayout` on static plan pages), #834 (favourites) — accepted; #812 (home sentence hero) — **rework** (adds 328 px).

**Measured on a production build of `main` at `9c54072` (page height / links in `<main>` / horizontal overflow):**

| Page | 390 px | 320 px | Verdict |
|---|---|---|---|
| `/` | 2.29k / 14 / none | 2.37k | at the decision-19 limit, no growth |
| `/poradniki` | 3.15k / 75 / none | 3.30k | fine; 29 links or buttons under 32 px high — see the tap-target issue |
| `/kalkulatory` | 2.76k / 343 / none | 2.86k | fine |
| `/narzedzia` | 4.6k → **2.15k** / 33 / none | 2.23k | done (#819) |
| `/slownik` | 32.5k → **3.28k** / 268 / none | 3.52k | done (#817); print fixed in #836 |
| `/tempo` | 11k → **3.48k** / 247 / none | 3.64k | done enough; search is the remainder of #809 |
| `/katalog` | **6.86k** / 73 / none | 7.89k | #825 brings it to 2.1k |
| `/plany`, `/starty`, `/blog` | 1.88k, 1.22k, 1.01k | — | fine |
| guide `jak-zaczac-biegac` | 3.29k / 30 / none | 3.72k | fine |
| calculator `tempo-czas-dystans` | 2.58k / 102 / none | 2.75k | fine |
| Footer (phone) | 277 px (was ~25 links in five rows) | — | decision 6 target met; #569 can close after a check |

No horizontal overflow on any measured page at 320 or 390 px.

Decisions added:
21. **A guard test is never deleted by a restyle PR.** A redesign may change a test's subject, but the invariants (every page listed, every item has copy, every item in exactly one group) stay; the Lead rejects a PR that drops them.
22. **Hero compensation rule.** A new block above the fold on the home page must remove or merge an existing block of at least the same height (lead paragraph, duplicate button, secondary row). Measured on a production build of `main` before and after, not estimated.
23. **Motif is judged on the QA matrix, not by size.** `RouteLine` stays one thin line per hub header (decision 13); no enlarging or extra placements until the QA lane's filled screenshot set exists.
24. **Collapsed groups must stay printable** where the page was printable before (glossary, plans, tools); print opens every group (#836).
25. **One taxonomy, one list per hub.** Goal/topic tiles are the group headers (a tile jumps to or opens its group). Tiles followed by a second list of the same names is duplicate navigation and is rejected — this applies to `/poradniki` (tiles + 7 topic rows) and to the calculators hub (five goals shown as tiles, again as featured cards' categories, again as groups). Featured cards stay: they are the "big number" entry, not a taxonomy.
26. **Home compensation, concretely (answer to #812).** Below `sm`, the five hub cards become a compact 2-column grid of icon + title (no description line; the description stays from `sm`). That saves more than the 328 px the sentence block adds, so the sentence calculator may land together with this change; the lead paragraph is dropped in favour of the block's title. The home stays ≤ ~2.3k px at 390 px, measured.
27. **Public menu sheet:** content links (hubs) and account links (Zaloguj się, Otwórz panel) are separated by a divider; all content links have the same emphasis; the sheet has an opaque background (nothing of the page shows through). The "report a bug" link in the footer uses the footer link style.
28. **Search fields always have a visible label and a placeholder** (`/poradniki` currently has neither a placeholder nor a tight gap below). Featured-card descriptions are written to fit two lines instead of being cut with an ellipsis.

Queue order for the next runs: #812 rework (decisions 22, 26) → #809 remainder (`/tempo` search, `/katalog` featured: one per category E, P, V, S, K) → one-list-per-hub fixes (`/poradniki`, calculators hub, issues from the QA batch) → menu/footer polish → #569 close-out → tap targets on `/poradniki` → `ToolLayout` result-first (#546) → panel alignment (#548, first step #827 accepted). QA lane (#547): filled-result, favourites and hub matrix outside the repo, plus a before/after height table in every UX PR.

## 16. Review round (2026-12-04, midday)

**Direction checks given (comments on the PRs):** #865, #860, #861, #866, #870 accepted; #869 (phone result peek bar) accepted with conditions (follow-up #871);
#812 (home sentence hero, reworked) accepted with one condition (time field must be typeable on the iOS numeric keypad). Nothing merged by the Lead.

**Measured by the PR authors (production build, 390 px):** `/` 2292 → 2378 px after the #812 rework (+86 px), `/kalkulatory` 2758 px and `/plany` 1880 px unchanged by #861,
footer 277 → 329 px in #860 (the report row moved in; whole pages are shorter). Not re-measured by the Lead in this round.

Decisions added:
29. **New home ceiling: ~2.4k px at 390 px.** The sentence hero (#812) costs +86 px net after the compensation of decision 26; this is accepted once and becomes the baseline. Decision 19 is superseded by this number; no other block may grow the home page.
30. **One accent button per calculator screen.** Fixed helpers such as the result peek bar (#869) may carry the single primary action; no second accent action next to it (§12 rule 4).
31. **Fixed bottom elements share one offset.** Anything pinned above the bottom navigation takes its offset from one shared constant (public bar and `PanelNav`), guarded by a test; the cookie banner (z-40) stays above them.
32. **Inputs for times accept a colon on phones.** Time fields use a text input mode (not `numeric`) so `50:00` can be typed on iOS; applies to the home hero and every calculator time field.
33. **Motif placements are frozen** (extends decision 23): no new `decor` or `RouteLine` placements until the QA matrix shows the 404, error, empty-state and hub headers in light, dark and 390 px.

Queue order for the next runs: land #865, #860, #861, #866, #870, #869 (after condition 1), #812 (after the colon fix) → #809 remainder (`/tempo` search, `/katalog` featured) → #845 / #847 → one-list-per-hub fixes (#863) → #871 → `ToolLayout` result-first (#546) → panel alignment (#548). QA lane (#547): add filled-result, 404/empty-state and 'result below the fold' cases.

## 17. Review round (2026-12-04, late morning)

**State:** `main` is red on the CI bundle-budget step (`/embed/kalkulator-tempa` 372/372 KB, owner decision #529), so no `ux` PR can merge yet. Review continues so the queue is ready when it opens.

**Direction checks given (comments on the PRs):** #875 (one list per hub) and #877 (`PanelPage` everywhere) accepted; #901 (article template for race, term, post) accepted with one condition (add 390 px measurements); #904 (sticky primary action) accepted with conditions; #812 (home hero) — the time-input condition is **still open** (`inputMode="numeric"` has no colon on iOS, decision 32). Nothing merged by the Lead.

Decisions added:
34. **No hard-coded bottom offset.** `StickyAction` (#904), the result peek bar (#869) and `BottomNav` each repeat `bottom-[calc(3.5rem+env(safe-area-inset-bottom))]`. The shared constant (decision 31, follow-up #871) lands first; later PRs import it.
35. **One pinned bar at a time on phones.** The form's primary action (`StickyAction`) and the result peek bar are never visible together: action while the form is in view, peek bar once a result exists.
36. **A restyle PR that drops tests must replace them with equivalent invariants** (applied to #875: tile-nav assertions became "no second list" + group-order + disclosure-count assertions).

Queue order for the next runs: unblock the budget (#529, owner) → #871 (shared offset) → #869 → #904 (after 34, 35) → #812 (after decision 32 fix) → #901 (after measurements) → #875, #877 → #809 remainder → #863 → `ToolLayout` result-first (#546) → #548.

## 18. Review round (2026-12-04, afternoon)

**State:** Quality merged #812, #869, #879, #906, #917, #919 at 12:07 UTC; the bundle budget (#921, owner decision) still blocks eight PRs that fail only that step.

**Direction checks given (comments on the PRs):** #915 (theme switch in the footer) accepted and designated canonical; #922 (same issue #881, plus a phone-sheet placement and a different store file) — close or reduce after #915; #920 (result-first order on six calculators) accepted. #908 accepted earlier. #911, #912, #913 not re-reviewed (small, no new patterns).

Decisions added:
37. **One control, one place.** A global setting that already has a home (theme: footer) is not repeated in the phone menu sheet or the bottom bar; the sheet stays short (decision 27). Two PRs for one issue: the one with the `ux` label and the earlier review is canonical, the other is closed or reduced to what is missing. Claiming an issue (`ready` → `in-progress`) must happen before the branch is opened.
38. **Every `ux` PR carries a before/after height table at 390 px for each touched page**, not one example (decision 20 applies to authors too).
39. **Long articles get a table of contents** (issue #923): closed disclosure on phone (+ ≤ 56 px), sticky list from `lg`, built from the rendered headings. No per-guide data.

Merge order for `ux` PRs once the budget is resolved (#921): #915 → #911 → #912 → #913 → #920 → #908; #922 only if reduced. Then #871/#924, #845, #809 remainder, #923, #925 (panel home), #926 (QA matrix run), #548.

## 19. Review round (2026-12-04, afternoon, second pass)

**State:** `main` still fails only the bundle-budget step (#921, owner decision); twelve team PRs wait for it. Merged since §18: #912, #913 (pressed state, clear-fields) and the home/hub PRs listed there. Nothing merged by the Lead.

**Direction checks given (comments on the PRs):** #941 (shared card surface and search input) and #944 (outline gaps: print, accessible name, test) accepted; #948 (example result in the calculator empty state) accepted with conditions — see decision 40.
**Queue housekeeping:** #538, #776 and #797 closed as delivered (measurements in §15). New issues: #951 (tool screens on phone), #952 (secondary pages on the page templates, breadcrumbs), #953 (hub measurement guard).

Decisions added:
40. **A sample is never styled as a result.** An example value shown before the user has calculated (empty state, hub cards) is muted, labelled "Przykład" with the input it stands for, and stays outside live regions. The real result uses the full `BigNumber` weight and is announced.
41. **Migration PRs add no decoration.** A PR that moves hand-rolled surfaces onto `Card` / `SEARCH_INPUT_CLASS` changes radius, padding and focus only; new `RouteLine`/motif placements stay frozen (decision 33).
42. **Secondary pages are in scope of the templates.** `/dla-klubow`, `/pomoz`, `/roadmapa`, `/zmiany`, `/bieganie`, `/odznaka` get breadcrumbs and the §5.2 summary-first pattern (#952); legal pages keep their wording.

Queue order for the next runs: unblock the budget (#921) → merge order of §18 → #948 (after its conditions) → #941 next batch → #924 → #845 → #809 remainder → #925 → #951 → #952 → #926 and #953 (QA) → #548.

## 20. Review round (2026-12-04, evening)

**Direction checks given (comments on the PRs):** #956 (secondary pages on templates) accepted; #957 (`ListLink`, shared `Disclosure`) accepted with one condition (missing "before" column of the height table, decision 38); #959 (blog post on the article template) accepted. Nothing merged by the Lead; `main` still waits for the bundle budget (#921).

Decisions added:
43. **Long chronological pages show the latest first.** `/zmiany` (3.7k px at 390 px) shows ~10 latest entries, older ones by month under `Disclosure`; print opens all (decision 24). Tracked as a new `ux` issue; it does not block #956.
44. **Data pages stay outside the article template.** `/starty/[slug]` and `/trasy` keep their own layout but share the page chrome: breadcrumb, key facts first in one card, long text under `Disclosure`. Tracked as a new `ux` issue (Content lane).
45. **A missing baseline is a condition, not a blocker.** When a PR author has no "before" build, the PR may merge after the table is added from a `main` build (`VISUAL_MEASURE`, #958); the Lead does not accept "after only" as final.

Queue order for the next runs: #921 (owner) → §18 merge order → #956, #957, #959 → #944, #941 → #809 remainder → #924 → #951 → `/zmiany` and data-page issues → #925 → #926 and #953 → #548.

## 21. Review round (2026-12-04, night) — panel priority

**Input:** owner feedback on board #9 (supervisor note, 16:52 UTC): the panel (`/app`, mobile) is falling behind and, next to the redesign, is the top priority (#963). `main` still waits for the bundle budget; 16 team PRs are red only on that step. Nothing merged by the Lead.

**Direction checks (state of the open `ux` PRs):**
- #915 (theme switch in the footer) is the canonical implementation of #881 (decision 37). #922 duplicates it (different store file, extra spot in the phone sheet) and is already `owner-decision`; recommendation to Quality: close #922, do not merge both. The phone-sheet placement stays out (decision 37).
- #956, #957, #959, #941, #944 stay accepted as in §18–§20. #957 still owes its "before" column (decision 45).
- #908 and #911 are accepted as direction-compatible; they merge in the order below.
- Budget: the Lead prefers #970 (scoped translators, removes ~100 KB gzip, no visible change) over raising the budget in #921, because raising it only hides the weight. If the owner approves #921 first, #970 still goes ahead as the real fix.

Decisions added:
46. **§5.4 is amended: the panel gets design work for features, not only alignment.** New panel screens (bulk import, week view) are designed on `PanelPage`, `EmptyState`, `BigNumber` and `Disclosure`; every such PR carries a 390 px before/after like any other `ux` PR. Health data (HR, laps) is never shown on a public surface.
47. **Batch operations show progress, a summary and an undo.** Pattern for any multi-file action (starting with the watch import of #963): per-file progress list (collapsible after completion), one summary sentence ("12 zaimportowano, 3 duplikaty, 1 nie do odczytu"), failures listed under a `Disclosure`, one "Cofnij import" action. No modal that blocks reading the summary.
48. **Panel home order is by moment:** next session or race countdown, then this week, then everything else under disclosures; one accent button per screen (#925, unchanged).
49. **Two PRs for one issue are resolved by the older `ux` PR.** The Lead names the canonical PR in a comment; the duplicate is closed by Quality, not merged.

New issues (`ux`, `ready`): #971 (watch-import screens), #972 (week view).

Queue order for the next runs: #921 or #970 (budget) → §18 merge order → #915 → #908, #911 → #956, #957, #959 → #845 → #925 → #966 (layout bundle) → watch-import screens → panel week view → #951, #924 → `/zmiany` and data pages (#961) → #926, #953 → #548.

## 22. Review round (2026-12-04, late evening)

**Input:** no new owner comments on board #9 since §21. `main` moved on (#974, #957, #956, #976, #978, #980, #983 merged; #968 analytics + consent banner landed). Open `ux` PRs: #915, #911, #908, #922 (all still red or waiting on the bundle budget / `owner-decision`), and the new #981, #984, plus #985 (no `ux` label). Nothing merged by the Lead.

**Direction checks:**
- #981 (`/starty/[slug]` key facts first, verification notes under one `Disclosure`): accepted. Matches §5.1/§8 (facts and organiser link first, provenance under a disclosure), same URL, nothing removed. Before/after heights are in the PR (−110 px at 390 px); screenshots were not attachable, which is acceptable under decision 45 for a small class-level change, but the visual tester should include one race page in the next matrix run (#926).
- #984 (calculator example preview, "Więcej opcji" disclosure): accepted with two notes. (1) The height gain on web is only ~14 px on three of four pages, so the value is the first-screen focus, not length; keep the disclosure to controls that are rarely changed (unit switch, gel carbohydrates) and do not extend it to the distance or time inputs. (2) The sample result must stay visually distinct from a real result (label first, muted) and must not be announced as one — this is already in the PR and is now a rule: **example previews are labelled, computed by core and never announced as results** (decision 50).
- #985 (large countdown with unit in the race hub header, part of #845): direction-compatible with §5.4 and decision 48. It lacks the `ux` label and a 390 px before/after; asked the author to add both.
- #915 remains the canonical theme switch (decision 37); #922 stays a duplicate, to be closed rather than merged (decision 49).

Decisions added:
50. **Example previews in empty states are labelled "Przykład: …", computed by `@wydolni/core` helpers, muted, and exposed to assistive technology as one grouped element, not as a result.** Applies to web and mobile.
51. **A disclosure that hides less than ~40 px of height is only justified when it removes a competing control from the first screen.** Otherwise leave the control visible; measure before/after in the PR (the measurement table already required).
52. **A PR that implements part of a `ux` issue carries the `ux` label.** Without it the team and the Lead cannot find it in the review queue.

No new issues this round: the `ux` + `ready` queue (#970, #972, #971, #966, #961, #951, #926, #925, #924, #845, #809, #548 and others) is above the target, and adding more would only grow the backlog while CI is blocked on the bundle budget.

Queue order is unchanged from §21 with #981 and #984 slotted after #959 (both are small and independent), and #985 with #845.

## 23. Review round (2026-12-04, night, late)

**Input:** no new owner comments on board #9 since §22. The bundle-budget blocker is gone (#995 merged); `main` builds again. Merged since §22: #915 (theme switch, canonical), #908, #911, #984, #985, #986, #988, #990, #993, #999, #1000. Open `ux` PRs: #981 (race page, key facts first) and #922 (theme switch in the phone sheet, `owner-decision`).

**Direction checks:**
- #981: still accepted (§22). It only needs a rebase onto `main`; no direction change.
- #922: duplicates #915 and conflicts with it. The only part not already on `main` is the theme switch in the phone More sheet, which decision 37 keeps out (the footer is the single place; the sheet is for navigation). Recommendation to Quality and the owner: close #922; no second implementation of the switch.
- #990 (shared `H1_CLASS` + guard test) is the model for the next guard: one test per shared role, not per page.

Decisions added:
53. **Home tile grids never leave an orphan on phone.** A group of N cards in two columns has an even N, or the last card spans the full width (#994 item 1, #966).
54. **Panel and public hubs for the same content share one component and one group list.** After #1000 the calculators hub is the reference; a new group is added in one place (#994 item 2 closed by #1000).
55. **Next work is verification, not new screens.** With the budget blocker removed, the order is: rebase #981 → #994 items 1 and 4 and #966 (layout bundle) → #951 and #924 (tool screens on phone) → #925 (panel home) → #971 and #972 (watch import, week view) → #926 matrix run after those land → #809 remainder.

No new issues this round: 12 `ux` + `ready` issues are open, so the queue is still above what the lanes can absorb.

## 24. Review round (2026-12-05, night)

**Input:** no owner (`OWNER`) comments on board #9 since §23. Merged since: #981, #1027, #1031, #1034, #1037, #1040. The only open `ux` PR is #922 (second theme-switch placement, `owner-decision`); it stays a duplicate of #915 and should be closed, not merged (decisions 37, 49). The Visual-test run of 2026-12-05 01:04 UTC on current `main` passed on all screens (home, menu, six hubs, calculators in app and public, guide, footer; light/dark/390/390-dark; no horizontal scroll at 320/390), so the QA condition of decision 33 is met.

**Direction checks and answers to open questions:**
- #1040 (HRmax under the advanced disclosure, web and phone): accepted; HRmax is a rarely changed input, so it fits decision 51.
- #1031 (no orphan home tile): accepted (decision 53).
- #961 (data pages): acceptance is met on `main` (breadcrumbs from one constant feeding JSON-LD, key facts first, guard test in #1037). It can be closed.
- Home "Zacznij tutaj" (#994 item 4, Visual-test observation): four identical text cards have low hierarchy. Answer: **differentiate by hierarchy, not decoration** (decision 56).

Decisions added:
56. **Home "Zacznij tutaj" gets hierarchy, not ornament.** The first card is the primary one (filled variant, the sentence-calculator entry); the other cards are secondary, each with its existing section icon from the design system. One `RouteLine` is allowed in the section header only (decision 13: one per header), never on each card. The freeze of decision 33 is lifted for this single placement because the QA matrix is green; all other new motif placements remain frozen. Height at 390 px must not grow by more than ~40 px (measurement table in the PR).
57. **Closing a `ux` issue needs its acceptance verified on `main`, not only a merged PR.** The lane lead states the evidence (PR number or test) in the closing comment.
58. **Verification before new screens stays the rule (decision 55).** Remaining order: #994 item 4 → #925 (panel home) → #971 and #972 (watch import, week view) → #937 → #926 matrix run after those land → #1009 and #1008 (design-system migrations, no decoration).

No new issues this round: 13 `ux` + `ready` issues are open (#1018, #1017, #1009, #1008, #972, #971, #937, #926, #925, #924, #994 and others), above what the lanes absorb in a run.

## 25. Review round (2026-12-05, morning)

**Input:** no `OWNER` comments on board #9 since §24. Merged since: #1045 (home "Zacznij tutaj" hierarchy, decision 56), #1046 (shared `FilterChip`), #1047 (panel bottom nav pinned in the screenshot set), #1048, #1049 (pace-table pages on the article template). Open `ux` PRs: #1050 (one pinned bar at a time) and #922 (second theme-switch placement, `owner-decision`).

**Direction checks:**
- #1050 (#924): accepted. It implements decision 35 with one body attribute and a CSS variant, no new component, and adds a guard that the cookie banner stays above both pinned bars. `verify` is green and the PR touches no gated path. Merge it as soon as Quality is ready; it conflicts with nothing in the queue.
- #1049 (pace tables on the article template): accepted after the fact. The reverted attempt on `/starty/<season>` was the right call (it breaks decision 22). Next in that lane: goal pages `/tempo/<slug>` and a compact header for season pages, with the same measurement table.
- #922: still a duplicate of #915 (decisions 37, 49). Recommendation unchanged: close it.
- Home check after #1045: the first card is the primary one and the section has one `RouteLine`, as decision 56 asks. No further motif placements until the #926 matrix has run.

Decisions added:
59. **A guard test checks a rule, not a class string, when it can.** #1050 asserts the `StickyAction` source contains the peek attribute selector; that is acceptable for a one-line variant, but a rule that spans several files (stacking order of pinned bars) is guarded by reading the shared constants, as the cookie-banner test does.
60. **Template rollouts report before/after height and link count even when screenshots cannot be produced.** A headless run without seeded data (races, tracks) says so in the PR and names the page for the Visual-test matrix, as #1049 and #1046 did.

No new issues this round: seven `ux` + `ready` issues are open (#972, #971, #926, #925, #809, #547 and #1017), which is above what the lanes absorbed in the last runs; the limit now is the bundle-budget decision (#921, `owner-decision`), not the size of the queue.

Order is unchanged from §24: #1050 → #925 → #971 and #972 → #809 → #926 matrix run after those land.

## 26. Review round (2026-12-05, midday)

**Input:** no `OWNER` comments on board #9 since §25. Merged since: #1050 (one pinned bar at a time), #1074 (own one-line benefit on the "Start here" guide cards, part of #966), #1076 (mobile calculator: back-to-goal link and neighbouring tools). Open `ux` PRs: #1071 (shared segmented switch and `InShort`) and #922 (second theme-switch placement, `owner-decision`).

**Direction checks:**
- #1071: accepted in direction. It replaces four hand-rolled switches with one component and moves `InShort` to the design system, which is what §7 asks for, and adds no decoration or URL. Two conditions before merge: the author adds before/after height and the 320 px check named by Visual-test (decision 60 covers the missing screenshots), and the bundle-budget step goes green. It is held only by the budget (`/narzedzia/tabliczka-tempa` at 372/372 KB); #921 (`owner-decision`) is the unblocker.
- #1074 and #1076: accepted after the fact. #1076 reuses the goal grouping of #776 instead of a new list, and #1074 is the "one benefit per card" rule of §8.
- #922: still a duplicate of #915 (decisions 37, 49). Recommendation unchanged: close it.

Decisions added:
61. **While the bundle budget is at its limit, UX PRs do not add client JS.** Prefer server components, CSS and removal of duplicated code; a PR that is net-negative in client bytes (like #1071 should be, once the four switches are gone) is the preferred way to regain headroom. A PR that needs more must say how many bytes and wait for #921.
62. **Panel work resumes in the declared order only after the budget decision.** #925 (panel home) and #971/#972 add client screens; they start when #921 is merged, or as server-rendered changes that do not grow the interactive bundle.

No new issues this round: seven `ux` + `ready` issues are open (#972, #971, #926, #925, #809, #547 and #1017), more than the lanes absorbed in recent runs. The limit is the budget decision, not the queue.

Order is unchanged from §25: #921 (owner) → #1071 → #925 → #971 and #972 → #809 → #926 matrix run after those land.

## 27. Review round (2026-12-05, afternoon)

**Input:** no `OWNER` comments on board #9 since §26. Merged since: #1083 (`/tempo` FAQ behind one disclosure), #1084 (shared `DangerPanel`), #1086 (`/tempo` and `/katalog` in the screenshot set), #1088 (`/tempo` hub polish, closes #1085), #1089 (goal and season pages on the article template). Open `ux` PRs: #1091 (hub header track lanes), #1071 (shared segmented switch, held by the bundle budget) and #922 (duplicate, `owner-decision`). #1090 (pair pace tool) has no `ux` label but adds a tool page.

**Direction checks:**
- #1091: accepted. One class string, motif kept as a quiet accent, text no longer crossed by lines (#966 finding 5). `verify` is green; Quality can merge it now.
- #1088 and #1089: accepted after the fact. They finish the `/tempo` lane of #809 (hub, goal pages, season pages) with measured height and link counts, as decision 60 asks. `/tempo` is now the reference for a hub that groups instead of listing.
- #1090: advisory note on the PR. A new tool page follows the tool template of §7 and enters the hub through the registry only; it must state its client-JS cost (decision 61).
- #1071: unchanged (accepted, held only by #921). #922: unchanged, close it.

**Observation for the whole team:** five PRs in a row (#1083, #1084, #1088, #1089, #1091) were server-only or CSS-only and merged without touching the budget. That is the pattern decision 61 asks for; while #921 is open, pick work of this kind first.

Decisions added:
63. **A hub is finished when it passes the `/tempo` test:** one primary list or filter, secondary lists behind one disclosure each, no second chip wall repeating another list, no repeated heading inside an open disclosure. Hubs still to check against it: `/poradniki`, `/narzedzia`, `/plany`, `/starty` (Visual-test records the 390 px height and link count of each in the #926 run).
64. **Decorative motifs never sit behind running text.** A motif that shares a row with text is faded out towards the text (as in #1091) or moved to the free edge; contrast is judged on the text, not the motif. This does not unfreeze any placements (decision 33 and 56 still apply).
65. **Closing `ux` issues that the merged work already satisfies is part of the lane's run.** #961 is satisfied on `main` (decision 57 evidence is in §24); #863 and #966 are closed by their authors once the remaining finding of each is fixed or declared fine, with the PR numbers in the closing comment.

No new issues this round: eight `ux` + `ready` issues are open (#1058, #972, #971, #926, #925, #809, #547 and #1066), still above what the lanes absorb. The limit remains the budget decision #921 for anything that adds client JS.

Order is unchanged from §26: #921 (owner) → #1071 → #925 → #971 and #972 → #809 remainder (`/poradniki`, `/narzedzia`, `/plany`, `/starty` check by decision 63) → #926 matrix run after those land.

## 28. Review round (2026-12-05, morning, second pass)

**Input:** no `OWNER` comments on board #9 since §27. Merged since: #1091, #1092 (review round §27), #1096 (`/narzedzia` next-step card), #1098 (mobile pill `Button`), #1118 (calculators hub: one disclosure per goal). Open `ux` PRs: #1115 (city pages on the article template, `/starty` on the hub header), #1071 (shared segmented switch, held by the bundle budget) and #922 (duplicate, `owner-decision`).

**Direction checks:**
- #1115: accepted. Server-only, no URL or colour change; `/bieganie/<city>` gets one next-step card and sources and other cities fold into disclosures, which is decision 63 applied to the last data page; `/starty` now shares the hub header. `verify` fails only on the bundle-budget step (main sits at the limit), not because of this PR. The 390 px height is unchanged (1676 px), so the gain is structure, not length — fine, as long as the `/starty` race card is measured in the #926 run (decision 60).
- #1098: accepted after the fact (web and mobile `Button` now share the pill and lane-fill language).
- #1096, #1118: accepted after the fact; with them `/narzedzia` and `/kalkulatory` pass the `/tempo` test of decision 63. Hubs still to record: `/poradniki`, `/plany`, `/starty` (390 px height and link count, Visual-test).

Decisions added:
66. **A page on a template keeps the template's order, even on data pages.** Breadcrumb, `InShort`, one next-step card, then groups under disclosures; "other items of the same kind" (other cities, other races) is a disclosure, never a second card row.
67. **Structure-only gains are reported honestly.** When a template rollout leaves height unchanged (as #1115 at 390 px), the PR says so and states what improved (one next step, fewer open groups); no claim of shorter pages without a measurement.

No new issues this round: eight `ux` + `ready` issues are open (#1017, #1058, #971, #972, #926, #925, #809, #547); the limit is still the budget decision #921 (`owner-decision`) for anything that adds client JS.

Order is unchanged from §27: #921 (owner) → #1071 → #925 → #971 and #972 → #809 remainder (`/poradniki`, `/plany`, `/starty` check by decision 63) → #926 matrix run after those land.
