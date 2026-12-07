# UX direction — the daily app (panel `/app` + mobile)

Owner of this document: UX Lead. Rewritten on 2026-12-05 after the owner's product direction (#1130): **the app comes first, content pages are frozen.**
Companion to `IDENTYFIKACJA.md` (colours, Figtree, radii). Issues and PRs of the UX team carry the label `ux`.
The earlier content-page direction (hubs, article/tool templates, public navigation, decisions 1–67) lives in
`ux-kierunek-tresci-archiwum.md`; its components and rules stay valid where they are already shipped, but we no longer extend it.
A new idea that is not covered here goes to the UX Lead on the team board (#9) first.

## 0. Hard constraints

- **Colours and Figtree stay.** No token value changes in `packages/ui-tokens`; WCAG AA is guarded by tests.
- **No new npm dependencies, no new external addresses, no new tables/columns** without `owner-decision` (#1130 §3). A screen that needs stored data the app does not have yet is split: UI on existing data first, the data part as a separate `owner-decision` issue.
- **Health data stays private**: diet, weight, sleep, HR, HRV never on a public surface, never in share images unless the user picked it explicitly. Strava data never to AI or other users.
- **AI is fail-closed**: design and test with `AI_PROVIDER=fake`; every AI-fed screen has a complete non-AI path (manual entry) and says what was estimated.
- **Content freeze**: no new content pages, calculators, tools, guides, SEO pages. Fixes to existing content only.
- **Bundle budget** (decision 61 of the archive, still on): main sits at the limit until #921 is decided. Prefer server components, CSS, deleting duplicates; say how many client bytes a PR adds.
- Every visual PR: screenshots light, dark, 390 px (320 px for forms), before/after; 44 px touch targets; focus visible; Polish text through translation files.

## 1. Audit of the app today (2026-12-05, code audit of `main`; the panel needs a login, so screenshots of it wait for the Visual-test lane, see §8)

| Area | Finding | Why it matters for the daily user |
|---|---|---|
| Panel home (`DashboardScreen`) | A stack of ~12 conditional cards (reluctance, first plan, year promo, last week, break/missed adapt, week, steps, mood …) with no order by moment. | Opening the app does not answer "what do I do now?". |
| Nutrition (`/app/zywienie`) | One long page: target, meals, water, quality, wellness, foods, settings, export in one scroll. | Logging a meal is the most frequent action and is buried among settings and export. |
| Calendar | No month/week view; the plan, journal, nutrition and year view are separate screens (`/plan`, `/dziennik`, `/zywienie`, `/rok`). | No place that shows a day across training, food and weight. This is the owner's main scenario. |
| Mobile tabs | Dziś · Plan · Dziennik · Cele · Więcej; nutrition is under *Więcej*. | Food logging is 3–4 taps away from the home tab; the tab bar spends a slot on *Cele*. |
| Photo logging | Exists as a panel in the assistant (`meal.ts`, owner-only); mobile `AddMeal.tsx` is a 386-line form. | The wished flow (camera → confirm → save in ≤ 3 taps) is not the primary path. |
| Estimates | Kcal shown as a single number. | False precision; users cannot see when a number is a guess. |
| Empty and first-run states | `FirstPlanCard`/`EmptyState` exist per screen, no guided first run (goal, profile, import, first log). | The owner is the first real test user; every later user starts empty. |
| Navigation | Panel sidebar mirrors the data model (many entries); phone web has a bar, mobile app another. | Same destinations are named and ordered differently on web and mobile. |
| Content leftovers | Content pages are in good order (hubs pass the `/tempo` test) — done, out of scope now. | — |

## 2. Research — patterns we adopt (patterns only; no brands or artwork copied)

Looked at nutrition and training trackers (MacroFactor, Cronometer, Fitatu, Yazio), training apps (Runna, Strava, Garmin Connect) and recovery apps (Oura, Whoop) — public descriptions and published design write-ups, summarised as principles:

1. **"Today" as the single start screen** with one state sentence and one primary action (Oura/Whoop readiness, Runna next session). Everything else below the fold.
2. **Log in as few taps as the data allows**: camera first, recent/favourites/"copy yesterday" before search, a barcode path, a quick-kcal escape hatch (Yazio/Fitatu/MacroFactor).
3. **Calendar as the hub**: month grid with a small marker per day (target met / over / under, training dot, weight dot); tap opens the day (Garmin Connect, Runna plan view).
4. **Rings and bars, not tables, for "how am I doing today"**; a number only with its target next to it (Cronometer/Yazio).
5. **Ranges and confidence instead of false precision** for estimated intake (MacroFactor adaptive targets, trends over single days).
6. **Trend over day-to-day noise**: weight as a smoothed line with the raw points faint; weekly summary with 3 plain observations (MacroFactor, Strava weekly).
7. **Plan follows reality**: missed/too hard/too easy produce a suggestion with one accept button, never silent changes (Runna).
8. **Mobile: bottom bar of 4–5 destinations, thumb-zone primary button, sheets instead of full-page forms**; offline-first logging with visible sync state.
9. **Progressive onboarding**: ask only goal and basics first; import and integrations offered after the first value (first log or first plan).

## 3. Principles for the app

1. **Today first.** Every entry point (web `/app`, mobile *Dziś*) answers: what is planned, what is logged, how recovered am I, what is the one next action.
2. **One screen, one job, one primary button.** Secondary actions are rows or icon buttons, settings and export live under *Więcej*/disclosures.
3. **Logging is cheap.** Frequent actions (meal, water, weight, how I feel) reachable from *Dziś* and the calendar day in ≤ 2 taps; ≤ 3 taps for a recognised photo meal.
4. **A number comes with its target and its certainty.** Estimated values show a range or a "≈" and the source (photo, database, own correction).
5. **Calm over dense** — numbers first but few at a time; at most 3 equal-weight blocks above the fold at 390 px; the rest under disclosures.
6. **Web and mobile say the same thing**: same destination names, order and empty-state wording; shared logic from `packages/core` (calendar day model, readiness, weekly observations), screens differ only in layout.
7. **Honest states**: loading skeleton, empty (what to do), offline (queued, with count), error (retry). No blank cards.
8. **The model picks, code computes** (CLAUDE.md): UI never shows a number computed by the model.

## 4. Information architecture

**Destinations (same on web and mobile, max 5 on the bar):**

| Slot | Label (PL) | Web | Mobile | Contains |
|---|---|---|---|---|
| 1 | Dziś | `/app` | tab *Dziś* | state sentence, today's training, nutrition status, readiness, one primary action, quick log row |
| 2 | Kalendarz | `/app/kalendarz` (new route, UX issue) | tab *Kalendarz* | month/week grid; day sheet with training, meals, weight, notes |
| 3 | Jedzenie | `/app/zywienie` | tab *Jedzenie* (moved out of *Więcej*) | the day log, add meal (camera first), water, foods |
| 4 | Dziennik | `/app/dziennik` | tab *Dziennik* | activities, import, records, year view, load |
| 5 | Więcej | menu | tab *Więcej* | Plan, Cele, Trendy, Buty, Starty, Połączenia, Profil, Ustawienia, Asystent, Dokumenty |

- **Plan** and **Cele** leave the bottom bar on mobile (reachable from *Dziś* by the training card and from *Więcej*); the **calendar** shows the plan, so a separate plan tab is redundant. No URL on the web changes; `/app/plan` and `/app/cele` stay.
- **Web panel sidebar** follows the same five groups; second-level entries sit under *Więcej*. On phone width the web panel uses the same bottom bar as the app.
- **Quick log** (a row on *Dziś* and a floating action on *Jedzenie*/*Kalendarz*): Photo · Recent · Water · Weight · How I feel.
- **Search** in the panel is for foods (inside *Jedzenie*) and activities (inside *Dziennik*), not global.

## 5. Screen templates

### 5.1 Today (`/app`, mobile *Dziś*)
Order by moment, at most three blocks above the fold at 390 px:
1. **State sentence + readiness chip** ("Spokojny dzień — odpoczynek po długim biegu", easy/normal/rest with the reasons one tap away; from `recovery.ts`/`wellness.ts`; absent when there is no data, never invented).
2. **Today's plan**: the session (or the race countdown) as one card with one primary button (*Start* / *Zapisz trening*); if missed or too hard, the adapt suggestion replaces the button with accept/dismiss.
3. **Nutrition status**: kcal ring with target (training-aware), three macro bars, last meal; primary action *Dodaj posiłek* opens the camera on the phone.
Below: week strip (7 days, planned vs done), weight trend sparkline, steps, mood, year/promo cards only when relevant — each a row that opens its screen. One accent button per screen.

### 5.2 Calendar (`/app/kalendarz`, mobile tab)
- **Month grid** (default on wide screens) and **week list** (default at 390 px): per day a kcal bar against the target (under / on / over uses text + shape, not colour alone), a training marker (planned / done / missed), a weight dot, notes dot.
- Tap a day → **day sheet** (bottom sheet on phone, side panel from `wide`): training, meals grouped by meal, water, weight, wellness; the same actions as *Jedzenie* for that date. Prev/next month, *Dziś* jump, week/month switch as one `Segmented`.
- Day summaries come from one function in `packages/core` (`calendarDay`) used by web and mobile; no new tables.

### 5.3 Nutrition day (`/app/zywienie`, mobile *Jedzenie*)
1. Date strip (swipe/arrow, tap opens the calendar) → **summary** (ring, macros, training-aware target note).
2. **Add row**: Camera (primary on the phone) · Recent · Favourites · Copy yesterday · Quick kcal · Barcode (phone). Search is a field, not a page.
3. **Meals** grouped (śniadanie … kolacja), each a row with items and kcal; swipe/overflow for edit, copy, delete; a ≈ range when estimated.
4. **Water, wellness** as compact rows. **Foods, settings, export** under *Więcej* disclosures — not on the main scroll.

### 5.4 Photo logging (mobile, then web upload)
Camera → recognised items appear as rows with grams (sliders, ±10 g steps, portion helpers: spoon, handful, slice, plate, piece) → totals with range and confidence → **Zapisz** (one tap when nothing is changed). Whole-plate mode: one field "waga talerza", code splits proportionally; corrections are remembered as personal portions (code, not AI). Failure of the recogniser (or `AI_PROVIDER` off) falls back to the *Recent/Search* path with a plain sentence, never an empty screen.

### 5.5 Weekly report and trends
`/app/trendy` becomes the weekly report: week selector, **three observations** (explicit rules from core, each with the numbers behind it under a disclosure), then charts in a fixed order — load, consistency, nutrition vs target, weight trend, sleep. Same screen on mobile. A chart always carries a text summary and a table alternative (existing `HiddenTable` pattern).

### 5.6 First run and empty states
A new user sees one card with **one question at a time**: goal → basics → (later) import. After the first logged meal or planned session the screen switches to the normal *Dziś*. Every empty list states what it will show and has one button (`EmptyState`). Imports and integrations are offered in *Połączenia* (§5.7) and as a single nudge on *Dziś* after the first value.

### 5.7 Connections (`/app/ustawienia` section, mobile *Więcej › Połączenia*)
One list of rows: Garmin export import, Apple Health / Health Connect (mobile, until the native package is approved: row shown as "wkrótce", no action), calendar feed, Strava, FIT export. Each row: status, last sync, one action; health scopes name what is read and where it is shown. Fail-closed: a row without owner approval is not shown as active.

## 6. Component patterns (design system, web `components/ui` + mobile `components/ui`)

Reuse what exists first: `PanelPage`, `Card`, `EmptyState`, `BigNumber`, `Disclosure`, `Segmented`, `InShort`, `NextStepCard`, `Badge`, `Notice`, `Stat`, `Row`, pill `Button`. To add (one shared look on web and mobile, tokens only, tests):
`ProgressRing` (value/target, text alternative), `MacroBars`, `DayCell` and `CalendarGrid`/`WeekList`, `DaySheet` (bottom sheet ↔ side panel), `QuickLogRow`, `PortionSlider` (±10 g, labelled value, keyboard operable), `RangeValue` (≈ a–b with confidence label), `SyncBadge` (synced / queued N / offline), `StepFlow` (onboarding one question at a time).
Rules: one primary button per screen; a card is one tap target or contains rows, never nested cards; every chart has a text equivalent; colour is never the only signal (shape + label); sheets trap focus and close with the back gesture/Escape; 44 px minimum targets (48 px for primary actions on mobile).

## 7. Shown at once vs behind a disclosure (app)

| Always visible | Behind a row/disclosure/*Więcej* |
|---|---|
| State sentence, primary action, today's session, kcal ring | Reasons for readiness, macro details, history |
| Add-meal row (camera/recent/water) | Foods catalogue, templates, settings, export |
| Calendar grid and day markers | Per-day detail beyond the sheet summary |
| Three weekly observations | The numbers and charts behind each |
| Sync state when not "synced" | Integration details, import history |

## 8. Rollout plan (stages; each stage = few, bigger PRs)

**Stage A — foundation, no new client weight where possible (start now):** destination names and bar order (§4), `calendarDay` in core, `ProgressRing`/`MacroBars`/`RangeValue` primitives, Today re-ordered by moment (#925). Visual-test adds the panel set to the screenshot run (#926/#547): `/app`, `/app/zywienie`, `/app/dziennik`, `/app/trendy`, `/app/plan` at 390 px light/dark.
**Stage B — the owner's daily loop (P1):** calendar month/week + day sheet (web and mobile); nutrition day restructure; photo-first logging on mobile with plate-weight mode and portion helpers; estimate ranges.
**Stage C — insight (P2):** Today readiness card, weekly report, plan-follows-reality suggestions, fuel-for-training hints on hard days.
**Stage D — connections and first run (P3/P4):** *Połączenia*, import screens (#971), onboarding flow, offline/sync badge, empty-state pass over every screen.
**Stage E — polish and QA:** full-matrix visual run, 320 px and large-text checks, screen reader pass on calendar and rings, reduced-motion, mobile gesture/back behaviour.

Gates between stages: Stage B needs `calendarDay` (A); photo logging UI works with `AI_PROVIDER=fake`; any stage needing a migration or new dependency stops at an `owner-decision` issue (health connect package, new tables).

## 9. Lanes and issue map

| Lane | Takes |
|---|---|
| UX/Architecture | destinations, bar, sidebar, `Więcej`, Połączenia, onboarding flow |
| UX/Design-system | primitives of §6 (web + mobile), tokens-only, guard tests |
| UX/Content (→ panel screens) | Today, calendar, nutrition day, journal, trends/weekly report |
| UX/Tools (→ mobile flows) | photo logging, quick log, Today and calendar on mobile, offline states |
| UX/Visual-test | screenshot set for panel screens, 320/390 px matrix, checklist (`ux-qa-checklist.md`), regression finds |

Developers A (`nutrition`, `insights`) and B (`integrations`) build the logic; UX issues are paired with them through the `nutrition`/`insights`/`integrations` labels. Open `ux` issues carried over: #925, #971, #972, #926, #547, #1017, #966, #863. The new queue is filed on the board and linked from the board comment of this run.

## 10. Decisions

Decisions 1–67 of the archive stay valid for shipped content components. New decisions start at 68.
68. **App-first.** Until the owner says otherwise, UX effort goes to the panel and the mobile app; content pages get bug fixes only. The content PRs `#1115`, `#1127` (refactors on existing pages, no new content) may finish; no new content-page work starts.
69. **Destinations are named once** (§4) and used identically on web and mobile; a PR that renames or reorders a destination updates both or says why not.
70. **Primary action per screen:** *Dziś* → today's session or *Dodaj posiłek*; *Kalendarz* → open the day; *Jedzenie* → camera (phone) / add meal (web). A screen with two accent buttons is not accepted.
71. **Estimated numbers show a range or "≈"** and their source; a single bare number is only for values the user typed or a scale measured.
72. **Each new data screen has a text and table alternative for any chart, and a non-AI path** for any AI-fed input.
73. **Panel screenshots need a repeatable logged-in state.** Visual-test checks whether the e2e suite can open `/app` with a test session and local storage (no secrets, no real data); until that works, panel PRs say "no screenshots, logged-in screen" and Visual-test records the screens in the #926 run. Screenshot files stay out of the repo.
74. **`FreeNote` (the "free of charge" line, #746) lives on entry pages that answer one question** — articles, calculators, tools, single race/city pages. It is **not** shown under the H1 of hubs (`/poradniki`, `/starty`, `/slownik`, `/tempo`, `/kalkulatory`, `/narzedzia`): a hub is for choosing, and the promise is already on the home page and the footer. Behaviour-only change, no URL change; UX/Content may remove it from the hub pages in one small PR (content-freeze exception: fix, not new content).
75. **Review outcomes, 2026-12-05.** #1157 (shared destinations, Plan/Cele under *Więcej*) matches §4 — accepted, only the `ARCHITECTURE.md` edit holds it for the owner; the *Kalendarz* slot is added when #1133/#1134 land, not earlier. #1071 and #922 (shared switch/InShort, footer theme switch) are consistent with the direction. #1115 stays accepted. All three wait on the bundle budget (#921, owner decision) or on the owner, not on design.
76. **Hub pages drop `FreeNote` (follow-up to 74).** `/plany`, `/trasy`, `/biegi-cykliczne` and `/tabela-tempa` are hubs for choosing and follow decision 74. Shipped in #1214 (guard test covers all nine hubs); `/tabela-tempa` was first listed as a keeper here, but the hub list in 74 wins. Behaviour-only change, no URL change.
77. **Runner mode keeps *Plan* in the bar until *Kalendarz* ships.** Bar for runners: Dziś · Plan · Jedzenie · Dziennik · Więcej; when the calendar lands it takes the *Plan* slot (the calendar shows the plan). Other modes keep the four-item bar of #1157. In every mode the *Dziś* training card is the one-tap path to today's session. #1157 should be adjusted accordingly (comment on the PR); the *Więcej* list must still show Połączenia and Ustawienia without scrolling at 320 px.
78. **Today adopts the primitives next (#925), and new cards earn their place.** Order of work on `DashboardScreen`: #925 re-orders by moment and adopts `ProgressRing`/`MacroBars`; only then do the product cards (#1186 weight trend, #1188 meal balance, #1189 water strip, #1190 streak chip) land, each as a **row below the fold** that opens its screen, never above the three blocks of §5.1. A PR that adds a card says which slot it takes and what it pushes down.
79. **Weekly adherence proposal (core `weeklyAdherence`, #1193) is shown as the adapt suggestion** in the plan block of *Dziś* (§5.1, point 2): one sentence with the reason, *Zastosuj* / *Odrzuć*, never applied silently, reason codes mapped to Polish copy in the translation files. Tracked as a UX issue paired with #1193.
80. **Calculator entry points (#776) are done.** UX/Tools audited `/kalkulatory`, `/app/kalkulatory` and the mobile screen: search first, favourites, featured cards, disclosures. No more work on them; Visual-test confirms on the next production deploy (a stale build is the likely reason the owner's screenshot looked older). Remaining keyboard/320 px checks ride on the logged-in matrix (#1145, #926).
81. **Review outcomes, 2026-12-05 (evening).** Merged and consistent with the direction: #1157 (destinations, with decision 77), #1198 (first-run card), #1206 (mobile `ProgressMeter`/`PortionStepper`; first screen that uses them must bring before/after), #1214 (hub `FreeNote`), #1216 (calculator result peek bar), #1200/#1204 (weight trend card, water strip: both are rows below the fold per 78). Open design work is the panel bundle #1207 (consent walls, button wall on `/app/plan`, long import help): layout only — one short consent card with the legal wording behind a disclosure, week first with plan adjustments behind one *Dostosuj plan* menu, import help as a disclosure; consent wording stays owner-gated. Next in order: #925 (Today by moment), #1133/#1134 (calendar, which then takes the *Plan* slot of the runner bar per 77), #1137 (nutrition day).
82. **Calculator result pages follow "key result first" (#1235).** On a calculator the big number and the next step stay visible; secondary units, tables and variants sit under one named disclosure. The PR is accepted in principle (existing page, no new content, no URL change); before it leaves draft it needs 390 px before/after screenshots in light and dark, the web build result in the description and a check that the intermediate-times block (printed) still opens by default. The same pattern is **not** rolled out to other calculators in bulk — content pages get bug fixes only (68).
83. **Tracked issues #1142 and #1145 are narrowed, not closed.** #1198 shipped the web first-run card and #1201 put the panel screens into the screenshot set. Left open: the mobile first-run flow and the empty-state audit table (#1142); the recorded baseline (card count and page height at 390 px per panel screen) and the logged-in state note of decision 73 (#1145).
84. **Race-predictor headline (#1244, merged) is confirmed.** The headline is the time for the next common race distance above the one the user entered (`predictionHeadlineTarget` in core, tested); the fitness index sits below. Because it is a prediction, decision 71 applies: the headline carries "≈" and the one-line note, never a bare number. No further calculator reordering (68, 80).
85. **Review outcomes, 2026-12-06 (early).** #1239 (mobile *Więcej* in three groups, same as the web panel) matches §4 and 77 — accepted; the group list must still show *Ustawienia* within one scroll at 320 px, and the *Połączenia* row joins the *Narzędzia i konto* group when it ships. #1241 (track-lane/route-line empty states) matches principle 7 (one sentence, one action); the decorative motif must stay hidden from screen readers. #1246 (streak shield note) is a note row below the fold per 78. Open design work, in order: #1207 → #925 → #1133/#1134 → #1137. Native-only PRs that cannot be captured in the cloud need a simulator screenshot from the owner's device or an explicit "no screenshot, native" note accepted by Visual-test (extends 73).
86. **Destination names follow §4 on both platforms.** *Żywienie* → *Jedzenie* and *Aktywności* → *Dziennik* in bar, sidebar, tabs, page titles and offline hints; the nutrition subtitle "Dziennik posiłków…" becomes "Posiłki i bilans kalorii" so *Dziennik* means only activities. Text only, no URL change, one PR for web and mobile (#1257). #1248 ("Dziś") is accepted separately.
87. **One `Notice`.** The nutrition (icon box) and plan (left border) variants merge into one `components/ui/Notice`: icon box (tone is never colour alone), tones ok/info/warn/bad, optional title, `announce` flag (#1258). #1250 (shared `ProgressBar`) is accepted; its track tint change needs no crop.
88. **Native PRs without screenshots.** The cloud cannot run the native app. A mobile-only PR that composes existing primitives (no new gesture, no new data) is accepted with an explicit "no screenshot, native" note; Visual-test records the screen at the next simulator run and files a bug if something is off. This extends 73/85 and lifts the hold on #1239, #1241, #1254.
89. **Remaining #966 hub nits are dropped under the freeze** (clamped Start-here descriptions, repeated disclosure labels): the hubs pass the `/tempo` test and content gets bug fixes only (68). #1253 (calculator link removed from the guides hub) is accepted as such a fix. Items 2 and 3 of #1251 (chip row on `/app/zywienie`, letter icons on home) stay open as panel work.
90. **Readiness card on Today (#1269, web half of #1139) matches §5.1 point 1.** Chip in words plus one sentence, reasons under "Dlaczego?", shown only with health consent, no invented verdict without today's data. Accepted. It sits under `GoalTiles` for now; when #925 reorders *Dziś* by moment it moves into block 1 (state sentence) — #925 owns that move, and #1269 does not need to wait. Still needed before merge-by-design: light/dark/390 px screenshots from the Visual-test lane (#1145). The mobile half stays on #1139.
91. **Content-page layout work does not resume.** Answer to UX-Content and UX-Tools: the freeze of 68/80/89 stands; no bulk pattern roll-outs, no new hub work. Both lanes move to panel screens: UX-Content takes #1207 (consent walls, button wall, import help), then #925 (Today by moment) once #1207 is merged; the chip row on `/app/zywienie` (#1251 item 2) rides with #1137. UX-Tools takes the mobile flows #1141, #1135, #1144 (compose existing primitives per 88).
92. **#1188 (meal balance indicator) is re-scoped by Product, not built.** `mealScore` is already shown on web and mobile; the issue becomes a wording/placement check on the existing indicator or is closed. No second indicator on *Dziś* (78: a card must earn a slot).
93. **Review outcomes, 2026-12-06 (morning).** #1272, #1273, #1279, #1271 merged and consistent with the direction. #1280 (phone Trends: volume and weight cards) is accepted; the follow-up on #1278 puts the `weekObservations` block above them. #1281 (fuel for hard days on the weekly nutrition card) is accepted in principle with one requirement: carbs and protein that come from estimated meals carry "≈" (71), targets stay plain.
94. **Fuel and weekly nutrition rows are below-the-fold rows.** The fuel-for-hard-days block (#1281) and similar weekly-card additions follow 78: a row that opens its detail, never above the summary and add row of §5.3, and it moves under a disclosure if #1137 needs the room. Guidance wording stays calm ("consider…"), never a verdict.
95. **Review outcomes, 2026-12-06 (late morning).** Merged and consistent with the direction: #1289 (shared `PanelSkeleton`, principle 7), #1290 (race goal check — an `≈`-free card is fine because it compares the user's own runs with a goal, no estimate), #1292 (month grid keyboard navigation and kcal bar — satisfies the keyboard half of 5.2), #1293 (phone *Jedzenie* error with retry, native note per 88). #1288 (*Połączenia* in *Narzędzia i konto*) matches 85 and is accepted; Visual-test already checked 320/390 px. `SyncBadge` stays parked: the phone is local-mode and has no sync queue, so there is no honest state to show (answer to UX-Tools).
96. **#1291 (panel bundle, #1207) is accepted in principle, with two conditions.** The plan adjustments behind one *Dostosuj plan* disclosure and the import-help disclosure match 91 and §7. The consent change is different: folding the explanation and data note of `ConsentGate` under a disclosure touches what the user reads before consenting, so it **waits for the owner** (legal wording gate), and the PR is split or the `ConsentGate` hunk is dropped if the owner does not confirm. The checkbox text stays visible either way. Showing one consent card at a time on `/app/zywienie` is fine. Screenshots (light/dark/390) come from Visual-test before it leaves draft.
97. **Order of the next panel work, after #1291.** (1) #925 *Dziś* by moment — owns moving the readiness card into block 1 and adopting `ProgressRing`/`MacroBars`; (2) #1137 nutrition day, with the chip row of #1251 item 2; (3) #1133/#1134 add actions in the day sheet and the phone calendar tab, which then takes the *Plan* slot of the runner bar (77); (4) #1140 weekly report on `/app/trendy`. Mobile flows that do not need meal recognition (#1141 remainder, #1213, #1225, #1278) may run in parallel; #1135 and #1136 wait for the owner's decision on phone access to recognition. Product is asked to narrow #1141 and #1136 to their real remainder.
98. **Review outcomes, 2026-12-06 (midday).** #1303 (mobile *Więcej* order: Settings within one scroll at 320 px), #1304 (phone skeletons, principle 7; reduced motion respected) and #1309 (phone *Jedzenie* quick-log row: Posiłek · Woda) match §4–§6 and 70, and are accepted with the "no screenshot, native" note (88). #1309 is a shortcut, not a second accent button; the *Photo* and *Recent* chips of §5.3 join the row only when #1135 and the recent-meals data exist — no dead chips.
99. **#1308 (weight and sleep in the calendar day sheet, web part of #1299) is accepted in principle, with two layout conditions.** It is pre-approved own-data work (no migration, consent-gated, nothing public). (a) The day sheet stays calm (§5.2): training and meals first, the weight/sleep form as one compact row or disclosure ("Waga i sen tego dnia"), not an always-open form above them. (b) Values the user types are bare numbers (71); a value read back from a trend or an import keeps its source label. The phone half must use the numeric keypad and the same labels and order as the web form (69). Screenshots light/dark/390 px come from Visual-test before the PR leaves draft.
100. **#1305 (clamped hub descriptions) stays dropped** (89, 91): content hubs get bug fixes only, and a clamp is a reading choice, not a bug. Answer to UX-Content: stay on #1291 (screenshots pending) and then #925. Both open drafts (#1291, #1308) are waiting on Visual-test screenshots, not on design.
101. **Calendar sits in "Zdrowie i cele" on the web menu** (#1321), directly after *Jedzenie*, and also in "Więcej". Answer to UX-Architecture: this is accepted. The route stays `/app/zywienie/kalendarz` (no URL change); the exclusive active state is right. When the phone calendar tab (#1134) lands, the runner's bar gives its *Plan* slot to *Kalendarz* (77); the web menu then moves *Kalendarz* up to sit directly under *Dziś*.
102. **#1324 (*Dziś* by moment, #925 step 1) is accepted in principle.** Readiness first, then plan or adapt suggestion, then today and week; `GoalTiles`, last week, reluctance and year promo move below. Conditions for leaving draft: (a) screenshots light/dark/390 px with data and in the first-run state; (b) the reorder must not hide the adapt suggestion behind the readiness card when health consent is off (the plan block then starts the page); (c) the remainder of #925 (`ProgressRing`/`MacroBars`) is a second step, not a reason to hold this one. It may run in parallel with #1291 (different files).
103. **#1291 may leave draft once the `ConsentGate` hunk is dropped or confirmed by the owner (96).** Visual-test posted the before/after (verdict: clearly better), so screenshots are no longer a blocker. The plan menu and import disclosures are accepted as they are.
104. **Review outcomes, 2026-12-06 (afternoon).** #1322 (shared toast with undo, principle 7) is accepted: reduced motion and a 44 pt undo match §6; quick-log and copy-yesterday adopt `useToast` next, haptics wait for an `owner-decision` on `expo-haptics`. #1327 (pull-to-refresh and an "updated N min ago" line on phone *Dziś*) is accepted: it is one calm line, not a card (78); the phone calendar and *Jedzenie* adopt it only when the screen exists. #1326 (meal template scaling) is a nutrition PR with a UX label: accepted for the scale control; the add-meal screen keeps a single primary button (70), the template chips stay a row under the add row (§5.3). No screenshots needed for the phone-only changes (88).
105. **No parallel contradicting work found.** Open `ux` PRs touch disjoint screens (menu, *Dziś* web, phone *Dziś*, toast, nutrition templates, panel bundle). Merge order requested by the lead: #1321 → #1322 → #1327 → #1326 → #1324 → #1291. Content pages stay frozen (91); drafts #1104, #1058 and #809 stay `on-hold`.
106. **Review outcomes, 2026-12-06 (evening).** Merged and consistent: #1348 (stale-import hint — one dismissible line, 78), #1350 (`Metric`/`MetricList` primitive and the pace/elevation motifs on the activity summary, own data only), #1351, #1352, #1353 (phone undo toast after copy-yesterday and meal removal, principle 7). #1349 (runner bar: *Calendar* takes the *Plan* slot, decision 77) is accepted in principle; it needs runner-mode 390 px light/dark screenshots, and the phone bar keeps *Plan* until #1134 — the divergence is accepted for now. #1291 meets the legal-wording condition of 96 (consent explanation visible again); it leaves draft after the answer about the weight/recovery consent card. Merge order of the remaining drafts: #1291 → #1324 → #1349 → #1338 → #1308. No conflicting work found; content pages stay frozen (91).
107. **Review outcomes, 2026-12-06 (night).** #1366 (neutral meal notes instead of the 1–10 number, #1188) is accepted: facts about the meal, never good/bad (78). Follow-up for the nutrition lane: the *day* score (`nutrition.quality.dayScore` in `QualityCard`, web and phone `DayExtras`) still shows a number, so the two levels now disagree; the day level gets the same treatment (a short descriptive line, no bare score) in a follow-up under #1188, not in this PR. A "low estimate confidence" flag, when it exists, is one quiet line, not a badge. #1357 (distinct *Calendar* icon) is accepted and ships with #1349; merge order of the open drafts: #1291 → #1324 → #1349 → #1357 → #1338 → #1308. The content-pages routine has nothing left in its lane (91); it is pointed at the nutrition day screen (#1137) when a panel PR for it is not already open, otherwise it idles.
108. **Review outcomes, 2026-12-06 (late night).** #1375 (phone undo toast after adding a meal or applying a template, principle 7) is accepted. #1373 (phone "I do not feel like it" card) is accepted with one change: it renders below the plan card, not between readiness and plan (§5.1 order, 78). #1376 (phone adherence proposal) is accepted as the adapt suggestion of block 2 (79): no card without a proposal, one accent button, one suggestion at a time above the plan. Phone *Dziś* now has a growing stack of conditional cards; any further card on it states the slot it takes and what it pushes down (78), and #925's mobile counterpart (order by moment) is the next phone task before more cards. No conflicting work found; merge order of the open web drafts stays as in 107.
109. **Review outcomes, 2026-12-07 (after midnight).** #1410 (day type and run distance behind one "Typ dnia: …" row on the nutrition day, #1137) is accepted: the current type stays visible, the row is 44 px, no client JS; the day-score follow-up of 107 and the mobile half stay open. It needs 390 px light/dark screenshots of the logged-in screen (Visual-test, decision 73) before leaving draft. #1413 (phone *Dostosuj plan*) is accepted as the adapt suggestion of 79: one collapsed action, preview with reasons, save only on confirm; native, so no screenshot (88). Process note for its author: PR descriptions are in English (CLAUDE.md, "Labels in English"). #1416 (10 s food-search timeout) is accepted as an honest state (principle 7): the message names the weak connection and offers retry. #1417 (readiness breakdown, #1380) is accepted in principle with one change: the signals go **inside the existing "reasons" disclosure** of the readiness card, not in a second `<details>` next to it — one readiness card, one disclosure (§7); a signal row without a number to compare (sleep, load) says what it was counted from, and "odbiega od Twojej normy" is text, never colour alone. It also touches the card that #1324 (*Dziś* by moment) moves into block 1, so #1324 merges first and #1417 rebases. #1412 (calendar training marker counts any workout) is consistent with §5.2 (marker planned / done / missed). Open `ux` work still touches disjoint screens; no contradicting work found.
110. **Review outcomes, 2026-12-07 (morning).** #1438 (web *Ten tydzień* card on `/app/trendy`, same observations as the phone) is accepted as the first step of §5.5 / #1140: it reuses `trendsObservations`, no new strings. The "numbers behind each observation" disclosure and the week selector are the next #1140 steps; the PR needs the `ux` label and 390 px light/dark screenshots. #1437 (±10 g phone portion stepper) is accepted for §5.4; native-only, so no screenshot (88); it waits only for the `main` merge. #1439 (phone week card loading and error-with-retry) is accepted as an honest state (principle 7) and does not close #1144 — only the offline badge is left there, parked until the phone has a sync queue (95). #1363 is narrowed to empty-state primary actions on calendar, journal and trends, the trends loading state and screenshots, because the rest is already on `main`. Merge order of the open web drafts stays as in 107; #1438 goes after #1324. No conflicting work found; content pages stay frozen (91).
