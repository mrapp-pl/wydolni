# Strength training module — plan

Decision: [004](../decisions/004-strength-module.md). Issues carry the `strength` label; the lane is written in each
issue body (`lane:core`, `lane:coach`, `lane:athlete`, `lane:ux`). This file is the team's single source of
direction for the module; the Strength lead keeps it current.

## 1. What people do today (a typical coach spreadsheet)

One sheet, several weeks laid out side by side (8 columns per week), each week with **Session A** and **Session B**.
Per exercise row (examples of the notation coaches use):

| Column | Notation examples | Meaning |
|---|---|---|
| exercise | `leg press jednonóż`, `hip thrust`, `pallof press`, `spacer farmera` | free text, Polish and English mixed |
| reps | `6`, `12`, `8+8`, `12+12`, `20m+20m` | `a+a` = per side (unilateral); `m` = distance instead of reps |
| sets | `2`, `3` | |
| intensity | `rir1`, `rir2`, `rir3`, empty | reps in reserve |
| tempo | `2011`, `2111`, `1120`, `-` | eccentric · bottom pause · concentric · top pause, in seconds |
| rest | `180s`, `240s`, `(30s)150s`, `(10s)120s` | `(x)` = rest between sides, then between sets |
| load | `30kg`, `2x8kg`, `-`, empty | later weeks may leave it empty for the athlete to fill |
| comment | a progression hint, a video link, "optional if there is time" | coach → athlete |

The athlete's report lives in **cell comments on the load cell**: the load really used, the variant (machine instead
of free weight), what went wrong, skipped exercises and why. Below the weeks there is often a loose list of
accessory/mobility drills (`clamshells 3x12 na stronę`, `deska 2x 80"`).

**What the module must fix:** the athlete's feedback becomes structured (per set: done / load / reps / RIR, plus a
note per exercise), the coach sees plan versus execution without opening comments, nobody hunts for a file.

## 2. Principles

- **Write it like the spreadsheet.** The coach types the same short notation (`8+8`, `rir2`, `2011`, `(30s)150s`).
  `packages/core` parses it into structured values for display, comparisons and progression; the raw text is kept, so
  nothing the coach wrote is lost or "corrected".
- **One tap when it went as planned.** The athlete's default action is "set done as planned". Corrections (load,
  reps, RIR) and a note are one step further. Works with one hand, 44 px targets, big numbers.
- **The model picks, code computes.** Volume, plan-vs-done, suggested next load — all pure functions in
  `packages/core` with Vitest tests built from the notation examples in §1.
- **Coach access only through an invite and RLS.** No shortcut around policies.
- **Words:** "tempo" already means running pace in the app. In this module the label is **"Tempo ruchu"** with a help
  text (`2011` = 2 s down · 0 s pause · 1 s up · 1 s pause).

## 3. Data model (one migration — approved and merged 12.12.2026, #2012)

Status: the tables, RLS, coach permissions and `profiles.modules` are in `supabase/migrations/` (pgTAP `16_strength`). `author_id` is nullable (`on delete set null`). `strength_library` stays local.

Additive only, with `supabase/rollback/*.down.sql`, pgTAP tests and the checklists from `ARCHITECTURE.md`
(`01_schema_guards`, `11_isolation_matrix`, `LOCAL_COLLECTIONS`, `TABLE_SPECS`, `migrate.ts`).

| Table | Key columns |
|---|---|
| `strength_programs` | `athlete_id`, `author_id`, `title`, `starts_on`, `weeks`, `status` (draft/active/archived), `notes` |
| `strength_sessions` | `program_id`, `week` (1…n), `label` (`A`, `B`, …), `position`, `planned_on` (nullable), `plan_day_id` (nullable, link to the calendar) |
| `strength_prescriptions` | `session_id`, `position`, `exercise` (text), `catalog_key` (nullable), `reps_text`, `sets`, `rir`, `tempo`, `rest_text`, `load_text`, `coach_comment`, `video_url`, `optional` (bool, "only if there is time") |
| `strength_exercise_logs` | `prescription_id`, `athlete_id`, `status` (done/partial/skipped/substituted), `substitute` (text), `athlete_note`, `coach_reply`, `logged_at` |
| `strength_set_logs` | `exercise_log_id`, `set_no`, `side` (null/left/right), `reps_done`, `distance_m`, `load_kg`, `rir`, `done` |

Plus `profiles.modules text[]` (see §5) and two new `coach_permission` values: `strength_read`, `strength_write`.

RLS:
- The athlete reads and writes everything of their own; a self-coached athlete is also the author.
- A coach with an **active** `coach_links` row: `strength_write` → insert/update/delete programs, sessions and
  prescriptions of that athlete; `strength_read` → read the athlete's logs; write **only** `coach_reply`
  (guard trigger like `guard_plan_day_notes`). The athlete cannot edit `coach_reply`; the coach cannot edit the
  athlete's logs.
- Tests: athlete A vs B, coach with invite, coach without invite, revoked link, Strava-sourced data untouched.

Is it health data? Loads, reps and RIR are training data, but notes can mention pain or injury. Treat notes like
`plan_days.athlete_note`: never public, visible to a coach only through an accepted invite.

## 4. Coach and invites

Today `coach_links` exists with invite RPCs that were **revoked** (fail-closed) on 3.11.2026, and the coach panel
(`/app/trener`) only holds AI-assistant athlete cards (`coach_athletes`) without real accounts.

Recommended model (owner decision):
- **No separate coach account type.** Any account can switch on the **"Prowadzę podopiecznych"** module; it shows
  the coach panel. A coach who also trains uses one account.
- The athlete invites the coach by e-mail (or the coach sends a link the athlete accepts), choosing permissions —
  default for this module: `strength_read`, `strength_write`, `plan_read`. Revocable at any time in settings.
- Reopening the invite RPCs needs: a consent text for sharing training data with a coach, the legal check from
  `docs/research/prawo_i_licencje.md`, and GPS privacy for activities (not needed for strength-only sharing).
- Until then the module works **self-coached**: the athlete writes (or imports) the program in their own account.

### 4a. Coach invite — strength plan only (prepared 14.12.2026, owner decision)

Narrow path that does not touch health data or GPS: the general invite RPCs stay closed; two new RPCs
(`20261214120100_strength_coach_invite.sql`, pgTAP `17_strength_coach_invite`):
- `create_strength_coach_invite(email)` → link with exactly `strength_read` + `strength_write`, one-time token, 7 days;
- `accept_strength_coach_invite(token, terms_version, terms_hash)` → only strength-only invites, only the invited
  e-mail, only with the coach's confirmation of the terms (TRN-WARUNKI-002), stored in `legal_events`
  (`coach_terms_confirmed`, version + SHA-256 of the text, link id);
- revoking: either side sets `status = 'revoked'` (existing policy and guard); access ends at once.

What the coach sees: the athlete's strength programs, sessions, exercises, set logs, **exercise notes** and skip
reasons; writes plans and `coach_reply`. Not: activities, routes, heart rate, sleep, weight, meals, races.
Through `profiles` (`is_linked_with`) the coach also sees display name, birth year and height — to review
(minimisation: a strength-only coach may not need height and birth year).

Stages (each its own PR):
1. Migration above — **owner decision** (opens a client RPC).
2. Athlete: settings card „Trener” → e-mail → link to copy/share (no e-mail provider; sending mail = new
   subprocessor decision); list of invites and coaches with „Cofnij dostęp”. Consent text below, ticked before the
   link is shown.
3. Coach: page `/app/zaproszenie/[token]` → log in → terms text below + checkbox → accept.
4. Coach panel „Podopieczni”: list of linked athletes → the existing editor and execution view scoped to the
   athlete (`athlete_id`), reply field. Data layer: a strength repo variant that reads/writes by `athlete_id`.
5. Phone: the athlete sees „Plan od trenera: <imię>” and the coach's replies (read path exists through RLS).

Coach account: registration is closed (`REGISTRATION_ENABLED`). Until it opens, the owner creates the coach's account
in Supabase (Authentication → Invite user) — **owner decision**.

Draft texts (Polish, for the owner and the lawyer; final wording goes to the translation files):
- Athlete, before sharing the link: „Trener zobaczy i będzie mógł edytować Twój plan siłowy. Zobaczy też Twój zapis
  serii, notatki do ćwiczeń i powody pominięcia (np. ból). Nie zobaczy biegów, tras, tętna, snu, wagi ani posiłków.
  Dostęp cofniesz w każdej chwili w Ustawieniach — trener traci go od razu.” + checkbox „Rozumiem i zapraszam”.
- Coach, at acceptance (TRN-WARUNKI-002): „Korzystam z danych zawodnika wyłącznie w Wydolni i wyłącznie po to, by
  z nim współpracować. Nie kopiuję, nie pobieram i nie udostępniam ich dalej. Zawodnik może cofnąć mój dostęp
  w każdej chwili.” + checkbox „Potwierdzam”.

Legal check before enabling (owner + lawyer):
- Regulamin § 8 ust. 2 lists „podgląd dziennika i planu, edycja planu, Notatki Trenera” — add the strength plan
  explicitly (legal document change = owner decision).
- Exercise notes and the „ból” skip reason can be health data (art. 9 RODO). Options: (a) treat the athlete's tick
  above as explicit consent for this scope (record it in `consents` with the link id, like `coach_health`);
  (b) hide notes and skip reasons from the coach unless a separate „Zgoda na wgląd Trenera” is given.
  Recommendation: (a) — the athlete writes notes for the coach; the text names it plainly.
- TRN-WARUNKI-002 is marked „po opinii prawnika” — the coach text above is the proposal to review.

## 5. Modules

- `profiles.modules`: any of `running`, `nutrition`, `strength`, `coach`. Defaults derived from today's `user_type`
  (runner → running; lifestyle → nutrition; both → running + nutrition); `user_type` stays for compatibility.
- Chosen at sign-up (step in onboarding, web `OnboardingForm`, mobile `witaj.tsx`) and changed in settings (web
  `/app/ustawienia`, mobile `wiecej/ustawienia`). Mobile gets the settings card it lacks today.
- Navigation reads modules: web `panelNav` in `apps/web/src/lib/navigation.ts`, mobile tabs and the "Więcej" groups.
  Switching off only hides; nothing is deleted. Before the migration lands, the choice is stored locally.

## 6. Screens

**Athlete — "Trening siłowy" (phone first, also web):**
- Today's session (or pick week/session): exercise cards with the prescription in one line
  (`3 × 8+8 · RIR 2 · 2011 · przerwa 150 s (30 s między stronami)`), coach comment, video link.
- Per set: a big "✓ zgodnie z planem" button; long-press or "zmień" → load, reps, RIR steppers (left/right for
  unilateral). "Pomiń ćwiczenie" with a reason chip (no time, no equipment, pain, other) and "zamiennik" (free text).
- A rest timer starts after a set (from `rest_text`; between sides first if given). Note per exercise.
- History per exercise: last time's load and reps shown on the card ("ostatnio 40 kg × 10").
- The session appears in the calendar, the week view and Today (web + mobile) and counts as training
  (`calendar-training.ts` already counts the `strength` sport).

**Coach — program editor (web first; phone read-only at first):**
- Grid like the spreadsheet: rows = exercises, columns = reps, sets, RIR, tempo, rest, load, comment, video.
  Keyboard: Tab/Enter moves like a spreadsheet; paste rows from Excel/Google Sheets.
- Copy week (with "+1 rep" / "+2.5 kg" progression helpers from `packages/core`), copy session, reorder by drag.
- Exercise names with suggestions from a catalog in `packages/core` (Polish names, aliases, unilateral flag,
  equipment) — free text always allowed.
- Execution view: plan vs done per exercise (green = as planned, amber = changed, grey = skipped), athlete notes,
  reply field. Week summary: sessions done, volume, notes waiting for a reply.

**Import of the current spreadsheet:** read `.xlsx` (no new dependency: `packages/data/src/xlsx-read.ts` reads ZIP;
add deflate through the platform `DecompressionStream`), detect week blocks (`Tydzień N`, `Trening A/B`, header row),
map columns, take cell comments as athlete notes. Preview before saving.

## 7. Phases and the first issues

**Phase 1 — no migration (starts now):**
1. `lane:core` Notation parser/formatter for reps, sets, RIR, tempo, rest, load — tests from every row in §1.
2. `lane:core` Domain types, plan-vs-done comparison, session/week volume, "last time" lookup, progression helpers.
3. `lane:core` Exercise catalog (≈ 60 common exercises, Polish names, aliases, unilateral, equipment).
   Done and extended (10.12.2026): 448 exercises with categories and coach spelling, an own library with videos —
   see [`modules.md`](modules.md).
4. `lane:core` Local-mode data layer (`packages/data`) for programs, sessions, prescriptions and logs.
5. `lane:athlete` Athlete session screen on web (local mode) — set check, corrections, skip, note, rest timer.
6. `lane:athlete` Same on mobile (Expo).
7. `lane:coach` Program editor on web (local mode, self-coached) — grid, copy week/session, comments, video links.
8. `lane:athlete` Modules choice in settings and onboarding, navigation hides switched-off modules (local storage).
9. `lane:ux` Screen layouts, empty states and e2e paths (editor → log sets → execution view); screenshots.
10. `lane:coach` Import from the spreadsheet layout in §1 with preview.

**Phase 2 — migration (approved and merged 12.12.2026; data layer and sync merged, #2047; applied in production 14.12.2026):** tables, RLS, pgTAP, `profiles.modules`, coach permissions; Supabase data
layer and sync; modules saved to the profile. Next: coach stages 4–5 data layer and screens (#2083–#2085), blocked for invite UI only by owner items 6.2–6.4 in #2007.

**Phase 3 — coach access (owner decision on reopening invites):** invite flow in settings, coach panel list of
athletes, execution view and replies for a linked coach, notifications ("new notes from the athlete").

**Phase 4 — polish:** strength sessions in calendar/Today on both platforms, per-exercise history chart, progression
suggestions, accessory/mobility block ("clamshells 3×12 na stronę"), printing a week.

## 8. Owner decisions (one issue, `owner-decision`)

1. ~~Approve the phase 2 migration~~ — decided 12.12.2026: approved and merged (#2012).
2. Coach = module on any account (recommended) vs a separate coach account type.
3. Reopen coach invites for strength sharing (needs consent text and the legal check).
4. Default modules for existing accounts (recommended: derived from `user_type`, strength off until chosen).

## 9. Later: video form check (not in scope now)

A long-term idea: record a set on the phone and get feedback on technique. Recorded here so nobody builds
it early; it needs its own owner decision (new kind of data, possibly a new dependency).

Open-source pose estimation that could run **on the device** (the video never leaves the phone):

| Tool | Licence | Notes |
|---|---|---|
| MediaPipe Pose Landmarker (Google) | Apache-2.0 (code and published models) | 33 body landmarks; web (WASM), Android, iOS; the most practical start |
| TensorFlow.js pose-detection (MoveNet, BlazePose) | Apache-2.0 | runs in the browser; MoveNet is fast, 17 keypoints |
| MMPose / RTMPose (OpenMMLab) | Apache-2.0 | strong accuracy; server or ONNX export |
| OpenPose (CMU) | non-commercial academic licence | **not usable** |
| Ultralytics YOLO pose | AGPL-3.0 / commercial | **avoid** — AGPL would bind the whole app |

Shape of a future version: on-device landmarks → angles and bar path computed in `packages/core` (range of motion,
knee valgus, depth, tempo per rep) → plain feedback ("the knee moves inward in reps 6–8"), never a diagnosis.
Before any build: owner decision on storing video (default: do not store, keep only computed numbers), consent
wording, the dependency, and attribution (licence name, copyright, link) on the app's licences page.
