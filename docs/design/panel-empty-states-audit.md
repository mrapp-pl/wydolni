# Panel empty-state audit (UX/Architecture, 2026-12-07)

Part of #1142 (first run). Read-only audit of `/app` screens on `main` at `48bb2f5`: what a user with no data sees,
and whether it follows principle 7 of `ux-kierunek.md` ("honest states": one sentence of what will appear + one
action that works). No code changed in this PR. "Gap" rows are candidates for one follow-up PR each, owned by the
lane named in the last column; none needs a migration, dependency or new string beyond the screen's own copy.

Legend: **EmptyState** = shared `components/ui/EmptyState` (icon, one sentence, optional action). **Plain** = a bare
`<p>` with muted text, no icon, no action. **Loading** = route has `loading.tsx` (skeleton).

| Route | Screen | Empty state today | Action | Loading | Verdict | Lane |
|---|---|---|---|---|---|---|
| `/app` | `DashboardScreen` | `FirstStepsCard` (dismissible checklist, hides itself when done) until first activity, meal or plan; `WeekView` EmptyState "no plan" | *Make a plan* → `/app/plan` | no | OK | — |
| `/app/zywienie` | `NutritionScreen` → `MealsCard` | Plain "no meals" line | none (add-meal form is on the same screen) | yes | Gap: use EmptyState with the add-meal action (primary action rule, decision 70) | UX/Content (#1137) |
| `/app/zywienie` | `FoodsCard` (foods, recipes) | Plain lines | none | yes | Gap, low: fine while the card sits under a disclosure (#1137) | UX/Content (#1137) |
| `/app/zywienie` | `WellnessCard` trend | Plain line | none | yes | OK: a chart with no points, one line is enough | — |
| `/app/zywienie/kalendarz` | `NutritionCalendar` | text only; empty-state primary action is in #1441 | #1441 | yes | In progress | UX/Content (#1441) |
| `/app/dziennik` | `JournalScreen` | EmptyState page variant, title + text | yes (import/add) | yes | OK | — |
| `/app/rok` | `YearScreen`, `YearRecordsCard` | EmptyState | → `/app/dziennik` | no | Gap, low: add `loading.tsx` | UX/Content (#1363) |
| `/app/trendy` | `TrendsScreen` | EmptyState | → `/app` | yes | OK | — |
| `/app/tydzien` | `WeekView` | EmptyState "no plan" | → `/app/plan` | yes | OK | — |
| `/app/plan` | `PlanView`, `WeekEmpty` | EmptyState | yes | yes | OK | — |
| `/app/cele` | `GoalsScreen`, `Habits` | EmptyState for habits | yes | yes  | Gap: add `loading.tsx` | UX/Content (#1363) |
| `/app/buty` | `ShoesScreen` | EmptyState page variant | yes (add shoe) | yes  | Gap: add `loading.tsx` | UX/Content (#1363) |
| `/app/starty` | `RacesView` | EmptyState page variant | yes (add race) | yes  | Gap: add `loading.tsx` | UX/Content (#1363) |
| `/app/trener` | `CoachScreen` | EmptyState, no action | none | **no** | Gap, low: AI is fail-closed, check the text does not promise a coach while AI is off | UX/Tools |
| `/app/asystent` | `AssistantScreen` | disclosure, no empty list | n/a | **no** | OK | — |
| `/app/profil` | `ProfileView` | history EmptyState | none (form is the action) | yes  | OK | — |
| `/app/polaczenia` | Connections page | list of providers, no data list | n/a | yes | OK; imported-data summary has its own plain empty line | — |
| `/app/ustawienia` | `SettingsView`, `ImportedDataSummary` | plain "none" lines | none | yes | OK (settings is not a data screen) | — |
| `/app/wiecej` | menu | n/a | n/a | **no** | OK (static) | — |
| `/app/komponenty` | design-system preview | n/a (internal page) | n/a | no | OK | — |

## Summary

- Most routes already meet principle 7. Real gaps: **MealsCard has no action** (most visible, first screen after
  onboarding), and **five routes lack a skeleton**: `/app/cele`, `/app/buty`, `/app/starty`, `/app/rok`, `/app/trener`.
- Every gap above is already in the scope of #1363 (honest states pass, in progress) or #1137; this audit is the
  table #1363 can tick off. Nothing here is new work for the content freeze (#1130 lists the panel as the priority).
- Mobile first-run flow (the other half of #1142) is not in this table: it is native-only and needs the phone
  *Dziś* order (#925 mobile counterpart) first, so a flow that adds a card would push the stack down again (decision 108).

## Not verified here

Menu reachability of every route (bar, *Więcej*, sidebar) was not re-checked in this pass; that is the next
UX/Architecture audit step, with screenshots.
