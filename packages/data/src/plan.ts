// Plan treningowy (tabela plan_days) w trybie lokalnym + odczyt wykonania z dziennika (kolekcja activities,
// jeśli istnieje — prowadzi ją moduł dziennika; tu tylko czytamy). Liczenie (generator, reguły) w @wydolni/core.

import { addDays } from "@wydolni/core/calendar";
import { getUnit, UNIT_CATEGORIES, type Level } from "@wydolni/core/catalog";
import type { AdaptChange } from "@wydolni/core/plan-adapt";
import { hasKnownStartTime } from "@wydolni/core/activity-model";
import type { PlanDayEntry } from "@wydolni/core/meals";
import { dayHrLimit, estimateWorkKm, formatKm, formatWorkKm, isFittedDay, parseWorkKm } from "@wydolni/core/plan-week";
import { easyPacesOnly, shortenWarmUp } from "@wydolni/core/plan-paces";
import type { HrZone } from "@wydolni/core/zones";
import { resizeFittedSession, type ResizedSession } from "@wydolni/core/fitted-session";
import { readWorkoutAmount, sameWorkout, workoutFormOf, type WorkoutForm } from "@wydolni/core/workout-form";
import type { Tables } from "@wydolni/db";
import { type CollectionOptions, type NewRow, RowChangedError, type RowPatch, type WriteGuard, localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { KeyValueStore } from "./store";
import { round2 } from "@wydolni/core/round";

export type PlanDayRow = Tables<"plan_days">;
export type PlanDayStatus = PlanDayRow["status"];
export type TrainingPhase = NonNullable<PlanDayRow["phase"]>;
export type ActivityRow = Tables<"activities">;

/** Fazy z @wydolni/core (B, B+, S, T, R) ↔ enum training_phase w bazie. */
export type CorePhase = "B" | "B+" | "S" | "T" | "R";

export const PHASE_TO_DB: Record<CorePhase, TrainingPhase> = {
  B: "base",
  "B+": "build",
  S: "peak",
  T: "taper",
  R: "recovery",
};

export function phaseFromDb(phase: TrainingPhase | null | undefined): CorePhase | null {
  switch (phase) {
    case "base":
      return "B";
    case "build":
      return "B+";
    case "peak":
      return "S";
    case "taper":
    case "race":
      return "T";
    case "recovery":
    case "transition":
      return "R";
    default:
      return null;
  }
}

// Katalog jednostek nie ma jeszcze wierszy w bazie (tryb lokalny). Id jednostki liczymy deterministycznie z kodu,
// żeby po założeniu Supabase seed `catalog_units` mógł użyć tych samych id (kod ≤ 6 znaków ASCII → 12 cyfr hex).
const CATALOG_ID_PREFIX = "c47a1000-0000-4000-8000-";

export function catalogUnitId(code: string): string {
  const hex = [...code].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  return CATALOG_ID_PREFIX + hex.padStart(12, "0");
}

export function catalogCodeFromId(id: string | null | undefined): string | null {
  if (!id || !id.startsWith(CATALOG_ID_PREFIX)) return null;
  const hex = id.slice(CATALOG_ID_PREFIX.length).replace(/^(00)+/, "");
  let code = "";
  for (let i = 0; i < hex.length; i += 2) code += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
  return code || null;
}

/**
 * Wiersz planu → wpis dla `dayKindFromPlan` (core). Plan trzyma id katalogu (`catalog_unit_id`), a core rozpoznaje
 * jednostkę po kodzie — bez tej zamiany D1 krótszy niż 16 km wychodził w żywieniu jako „easy”.
 */
export function planDayEntry(
  row: Pick<PlanDayRow, "race_id" | "catalog_unit_id" | "title" | "intensity" | "planned_distance_m" | "status">,
): PlanDayEntry {
  return {
    race_id: row.race_id,
    unit_code: catalogCodeFromId(row.catalog_unit_id),
    title: row.title,
    intensity: row.intensity,
    planned_distance_m: row.planned_distance_m,
    status: row.status,
  };
}

export interface PlanDayInput {
  day: string;
  unit?: string | null;
  title?: string | null;
  description?: string | null;
  distanceKm?: number | null;
  durationS?: number | null;
  /** km pracy w strefach (formatWorkKm z core) */
  intensity?: string | null;
  hrLimit?: number | null;
  phase?: CorePhase | null;
  status?: PlanDayStatus;
  raceId?: string | null;
  position?: number;
  athleteNote?: string | null;
}

export function newPlanDay(input: PlanDayInput): NewRow<PlanDayRow> {
  return {
    user_id: LOCAL_USER_ID,
    day: input.day,
    position: input.position ?? 0,
    catalog_unit_id: input.unit ? catalogUnitId(input.unit) : null,
    race_id: input.raceId ?? null,
    title: input.title ?? null,
    description: input.description ?? null,
    planned_distance_m: input.distanceKm === null || input.distanceKm === undefined ? null : Math.round(input.distanceKm * 1000),
    planned_duration_s: input.durationS ?? null,
    intensity: input.intensity ?? null,
    hr_limit: input.hrLimit ?? null,
    phase: input.phase ? PHASE_TO_DB[input.phase] : null,
    status: input.status ?? "planned",
    athlete_note: input.athleteNote ?? null,
    coach_note: null,
    created_by: LOCAL_USER_ID,
    updated_by: LOCAL_USER_ID,
  };
}

/** What the workout numbers are counted from: always the athlete whose plan it is, also when a coach edits it. */
export interface WorkoutAthlete {
  level: Level;
  /** Pace on 10 km (s/km); null = no base result (or the coach has no access to it). */
  t10k: number | null;
  hrZones: HrZone[] | null;
}

/** Amount of a workout: distance or time (a day never keeps a leftover of the other one). */
export type WorkoutAmount = { km: number } | { durationS: number; title: string };

/**
 * Columns of a plan day set by hand: catalog unit + amount → title, description, km of work and HR limit (core).
 * One place for the athlete's own editor and for the coach. A time-based day carries its time as the title ("45 min").
 */
export function workoutFields(code: string, amount: WorkoutAmount, athlete: WorkoutAthlete) {
  const unit = getUnit(code);
  const timed = "durationS" in amount;
  return {
    catalog_unit_id: catalogUnitId(code),
    title: timed ? amount.title : (unit?.name ?? code),
    description: unit?.description ?? null,
    planned_distance_m: timed ? null : Math.round(amount.km * 1000),
    planned_duration_s: timed ? amount.durationS : null,
    intensity: timed ? null : formatWorkKm(estimateWorkKm(code, amount.km, athlete.level, athlete.t10k ?? undefined)) || null,
    hr_limit: dayHrLimit(code, athlete.hrZones),
  };
}

export const workoutFormOfRow = (row: Pick<PlanDayRow, "catalog_unit_id" | "planned_distance_m" | "planned_duration_s">): WorkoutForm =>
  workoutFormOf({ unit: catalogCodeFromId(row.catalog_unit_id), km: planDayKm(row), durationS: row.planned_duration_s });

/**
 * Edited form → the workout columns of the day; null = the amount cannot be read. A day without a catalog unit
 * (e.g. run-walk) keeps its name and description, only the amount changes. `timeTitle` = localized "45 min".
 */
export function workoutFormFields(form: WorkoutForm, athlete: WorkoutAthlete, timeTitle: (seconds: number) => string): RowPatch<PlanDayRow> | null {
  const amount = readWorkoutAmount(form);
  if (!amount) return null;
  if (form.unit !== "") return workoutFields(form.unit, "km" in amount ? amount : { ...amount, title: timeTitle(amount.durationS) }, athlete);
  return "km" in amount
    ? { planned_distance_m: Math.round(amount.km * 1000), planned_duration_s: null }
    : { planned_distance_m: null, planned_duration_s: amount.durationS };
}

/**
 * New km for a session of a level-based plan (same unit): the session with a longer or shorter easy part, or why it
 * does not fit. null = nothing changed, another workout, or not such a day.
 */
export function resizedPlanDay(form: WorkoutForm, row: Pick<PlanDayRow, "catalog_unit_id" | "planned_distance_m" | "planned_duration_s" | "title" | "description" | "intensity">): ResizedSession | null {
  const saved = workoutFormOfRow(row);
  const amount = readWorkoutAmount(form);
  if (!isFittedDay(row.intensity) || form.unit !== saved.unit || sameWorkout(form, saved) || !amount || !("km" in amount)) return null;
  return resizeFittedSession({ title: row.title, description: row.description, km: planDayKm(row) }, amount.km);
}

/**
 * Columns to save when the workout of an existing day was edited; null = the amount cannot be read. A session of a
 * level-based plan stays that session, with its paces, as long as the new km hold it; any other change takes the
 * catalog's workout (`workoutFormFields`).
 */
export function editedWorkoutFields(form: WorkoutForm, row: PlanDayRow, athlete: WorkoutAthlete, timeTitle: (seconds: number) => string): RowPatch<PlanDayRow> | null {
  const resized = resizedPlanDay(form, row);
  const fields = workoutFormFields(form, athlete, timeTitle);
  if (!resized?.fits || !fields) return fields;
  return { title: resized.title, description: resized.description, planned_distance_m: fields.planned_distance_m, planned_duration_s: null };
}

/**
 * Does the day carry a coach's work: added or last changed by someone else than the athlete, or with a coach note?
 * (`created_by` / `updated_by` are set by the database from the session.) A new block never deletes such a day.
 */
export function isFromCoach(row: Pick<PlanDayRow, "created_by" | "updated_by" | "coach_note">): boolean {
  const other = (id: string | null | undefined) => (id ?? null) !== null && id !== LOCAL_USER_ID;
  return Boolean(row.coach_note) || other(row.created_by) || other(row.updated_by);
}

const byDay = (a: PlanDayRow, b: PlanDayRow) =>
  a.day.localeCompare(b.day) || a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);

/** Wykonanie z dziennika dla jednego dnia (suma biegów). */
export interface ExecutedDay {
  date: string;
  distanceKm: number;
  durationS: number;
  count: number;
  /** sessions these runs are linked to, one entry per linked run (it can be a session of another day) */
  planDayIds: string[];
}

/** Pojedynczy bieg z dziennika (do rekordów miesiąca); `source` pozwala wykluczyć dane ze Stravy. */
export interface ExecutedRun {
  date: string;
  distanceKm: number;
  durationS: number;
  source: string | null;
  /** RPE 1–10 and catalog unit code of the logged run (for the easy-run effort observation) */
  rpe?: number | null;
  unitCode?: string | null;
  /** `treadmill` and `trail_run` are left out where pace against heart rate is compared */
  sport?: string;
  /** average heart rate of the run, bpm (for the aerobic efficiency trend) */
  avgHr?: number | null;
  /** average cadence, steps per minute (for the easy-run cadence trend) */
  avgCadence?: number | null;
}

/** How far from its session's day a run may lie and still be found by `runDates` (links by hand reach 3 days). */
export const RUN_LINK_MARGIN_DAYS = 7;

export const RUN_SPORTS: ReadonlySet<ActivityRow["sport"]> = new Set(["run", "trail_run", "treadmill"]);

/**
 * The day on which the athlete's own plan has this race, when it is still to come; null = the plan has no such day.
 * It differs from the date of the race after the race was moved, until the plan is built again.
 */
export function plannedRaceDay(rows: readonly PlanDayRow[], raceId: string): string | null {
  const days = rows.filter((d) => d.race_id === raceId && d.status === "planned" && !isFromCoach(d)).map((d) => d.day);
  return days.sort().at(-1) ?? null;
}

/**
 * Days that an older plan for this race leaves after the end of a new one: the race was moved to an earlier date. Only the
 * days up to its old race day, and only those after any other race still planned there (they lead to that race, so they
 * stay). When the athlete's own plan goes on after the old race day, the days before it belong to that longer plan, so only
 * the old race day itself is left over. null = nothing is.
 */
export function leftoverRaceDays(rows: readonly PlanDayRow[], raceId: string, planEnd: string): { from: string; to: string } | null {
  const to = plannedRaceDay(rows, raceId);
  if (to === null || to <= planEnd) return null;
  if (rows.some((d) => d.day > to && d.status === "planned" && !isFromCoach(d))) return { from: to, to };
  const other = rows
    .filter((d) => d.race_id !== null && d.race_id !== raceId && d.status === "planned" && d.day > planEnd && d.day < to)
    .map((d) => d.day)
    .sort()
    .at(-1);
  return { from: addDays(other ?? planEnd, 1), to };
}

export function createPlanRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const days = localCollection<PlanDayRow>(store, "plan_days", options);
  // Tylko odczyt: kolekcję zapisuje moduł dziennika (ten sam magazyn i prefiks).
  const activities = localCollection<ActivityRow & { catalog_unit_code?: string | null }>(store, "activities", options);

  async function listRange(from: string, to: string): Promise<PlanDayRow[]> {
    return (await days.listBetween("day", from, to, (d) => d.user_id === LOCAL_USER_ID)).sort(byDay);
  }

  let replacing: Promise<unknown> = Promise.resolve();

  /** One save of a new block; see `replacePlanned`. */
  async function replaceBlock(from: string, to: string, inputs: PlanDayInput[]) {
    const existing = await listRange(from, to);
    const own = existing.filter((d) => d.status === "planned" && !isFromCoach(d));
    const coach = existing.filter((d) => d.status === "planned" && isFromCoach(d));
    const kept = new Set(existing.filter((d) => d.status !== "planned").map((d) => d.day));
    const yieldsToCoach = (day: string, race: boolean) => {
      const there = coach.filter((d) => d.day === day);
      return there.length > 0 && (!race || there.some((d) => d.race_id !== null));
    };
    // New days first, in one write, and only then the old ones go: a save cut off half-way (a closed tab, no network)
    // never loses the plan. At worst some old days stay next to the new ones, and the next save removes them.
    const fresh = inputs.filter((i) => i.day >= from && i.day <= to && !kept.has(i.day) && !yieldsToCoach(i.day, Boolean(i.raceId)));
    await days.insertMany(fresh.map(newPlanDay));
    const changedIds = await days.removeSeen(own);
    const removed = own.length - changedIds.length;
    const changed = new Set<string>();
    for (const id of changedIds) {
      const now = await days.get(id);
      if (!now || now.day < from || now.day > to) continue;
      coach.push(now);
      changed.add(now.day);
    }
    let added = fresh.length;
    if (changed.size > 0) {
      // The coach changed a day while the plan was being saved: the new day gives way to it, as to any day of the coach.
      const before = new Set(existing.map((d) => d.id));
      for (const d of await listRange(from, to)) {
        if (before.has(d.id) || !changed.has(d.day) || d.status !== "planned" || isFromCoach(d) || !yieldsToCoach(d.day, d.race_id !== null)) continue;
        await days.remove(d.id, d);
        added -= 1;
      }
    }
    return { removed, added, coachKept: coach.length };
  }

  return {
    days,
    listRange,

    async all(): Promise<PlanDayRow[]> {
      return (await days.list((d) => d.user_id === LOCAL_USER_ID)).sort(byDay);
    },

    add(input: PlanDayInput): Promise<PlanDayRow> {
      return days.insert(newPlanDay(input));
    },

    /** Pass the row the change was made from (`seen`) when it replaces the workout or its date: a coach may have changed it. */
    update(id: string, patch: RowPatch<PlanDayRow>, seen?: WriteGuard): Promise<PlanDayRow> {
      return days.update(id, { ...patch, updated_by: LOCAL_USER_ID }, seen);
    },

    /**
     * Saves a whole proposal (pause, lighter week…): rows changed since they were read (e.g. by a coach)
     * reject with `RowChangedError` before the first write. A change landing during the save still stops at its own row
     * (each write is guarded), so then a part of the proposal can be saved — but nobody's work is overwritten.
     */
    async applyPatches(items: readonly { row: PlanDayRow; patch: RowPatch<PlanDayRow> }[]): Promise<void> {
      if (items.length === 0) return;
      // Only the days of the proposal: a row that has left them meanwhile is missing here, which also means "changed".
      const dates = items.map(({ row }) => row.day).sort();
      const now = new Map((await days.listBetween("day", dates[0]!, dates[dates.length - 1]!)).map((d) => [d.id, d.updated_at ?? null]));
      const seen = new Map(items.map(({ row }) => [row.id, row.updated_at ?? null]));
      for (const [id, version] of seen) if (!now.has(id) || now.get(id) !== version) throw new RowChangedError("plan_days");
      for (const { row, patch } of items) {
        // One proposal can change the same day twice (moved, then shortened): the second write starts from the first.
        const saved = await days.update(row.id, { ...patch, updated_by: LOCAL_USER_ID }, { updated_at: seen.get(row.id) ?? null });
        seen.set(row.id, saved.updated_at ?? null);
      }
    },

    /** Only the status is written, so it never undoes a coach's change of the workout; no version check needed. */
    setStatus(id: string, status: PlanDayStatus): Promise<PlanDayRow> {
      return days.update(id, { status, updated_by: LOCAL_USER_ID });
    },

    remove(id: string, seen?: WriteGuard): Promise<void> {
      return days.remove(id, seen);
    },

    /**
     * Wstawia nowy blok w okresie [from, to]: usuwa tylko dni ze statusem „plan” (zrobione, zmienione
     * i pominięte zostają), a nowych dni nie wstawia tam, gdzie został dzień z innym statusem.
     * Dni od trenera (`isFromCoach`, także zmienione przez niego w trakcie zapisu) też zostają: `coachKept`.
     * Start z bloku wchodzi mimo treningu od trenera tego dnia — bez niego plan zgubiłby zawody.
     */
    replacePlanned(from: string, to: string, inputs: PlanDayInput[]): Promise<{ removed: number; added: number; coachKept: number }> {
      // One at a time: a second press waits and replaces what the first one saved, so no day is there twice.
      const next = replacing.then(() => replaceBlock(from, to, inputs));
      replacing = next.catch(() => undefined);
      return next;
    },

    /** Biegi z dziennika w okresie, zsumowane po dniu (plan vs wykonanie). Brak dziennika = pusta lista. */
    async executed(from: string, to: string): Promise<ExecutedDay[]> {
      const rows = await activities.listBetween("local_date", from, to, (a) => a.user_id === LOCAL_USER_ID && RUN_SPORTS.has(a.sport));
      const map = new Map<string, ExecutedDay>();
      for (const a of rows) {
        const e = map.get(a.local_date) ?? { date: a.local_date, distanceKm: 0, durationS: 0, count: 0, planDayIds: [] };
        e.distanceKm += (a.distance_m ?? 0) / 1000;
        e.durationS += a.duration_s ?? 0;
        e.count += 1;
        if (a.plan_day_id) e.planDayIds.push(a.plan_day_id);
        map.set(a.local_date, e);
      }
      return [...map.values()]
        .map((e) => ({ ...e, distanceKm: round2(e.distanceKm) }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },

    /**
     * Plan dates in [from, to] covered by a logged run: its own day, or the day of the session it is linked to. A run
     * linked to Monday's session but done on Tuesday covers Monday only, so Tuesday's own session stays open.
     * Runs are read with `RUN_LINK_MARGIN_DAYS` on each side: one made just outside the range can cover a day in it.
     */
    async runDates(from: string, to: string): Promise<string[]> {
      const [rows, planned] = await Promise.all([
        activities.listBetween("local_date", addDays(from, -RUN_LINK_MARGIN_DAYS), addDays(to, RUN_LINK_MARGIN_DAYS), (a) => a.user_id === LOCAL_USER_ID && RUN_SPORTS.has(a.sport)),
        days.listBetween("day", from, to, (d) => d.user_id === LOCAL_USER_ID),
      ]);
      const runs = rows.filter((a) => (a.distance_m ?? 0) > 0 || (a.duration_s ?? 0) > 0);
      const dayOf = new Map(planned.map((d) => [d.id, d.day]));
      // A link that points outside the loaded days: a session of another week, or one deleted since (then the run's own day counts).
      const elsewhere = [...new Set(runs.flatMap((a) => (a.plan_day_id && !dayOf.has(a.plan_day_id) ? [a.plan_day_id] : [])))];
      if (elsewhere.length > 0) for (const d of await days.listIn("id", elsewhere)) dayOf.set(d.id, d.day);
      const dates = runs.map((a) => (a.plan_day_id ? dayOf.get(a.plan_day_id) : undefined) ?? a.local_date);
      return [...new Set(dates)].filter((d) => d >= from && d <= to).sort();
    },

    /** Biegi z dziennika jako osobne wpisy (bez sumowania po dniu). */
    async executedRuns(from: string, to: string): Promise<ExecutedRun[]> {
      const rows = await activities.list(
        (a) => a.user_id === LOCAL_USER_ID && a.local_date >= from && a.local_date <= to && RUN_SPORTS.has(a.sport),
      );
      return rows
        .map((a) => ({ date: a.local_date, distanceKm: (a.distance_m ?? 0) / 1000, durationS: a.duration_s ?? 0, source: a.source ?? null, rpe: a.rpe ?? null, unitCode: a.catalog_unit_code ?? null, sport: a.sport, avgHr: a.avg_hr ?? null, avgCadence: a.avg_cadence ?? null }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },

    /** Logged sessions of the local dates `from`–`to`, with the instant of the start: input for the "last hard session" line. */
    async recentSessions(from: string, to: string): Promise<RecentSession[]> {
      const rows = await activities.listBetween("local_date", from, to, (a) => a.user_id === LOCAL_USER_ID);
      return rows.map((a) => ({ startedAt: a.started_at, durationS: a.duration_s ?? null, distanceKm: a.distance_m == null ? null : a.distance_m / 1000, rpe: a.rpe ?? null, sport: a.sport, timeKnown: hasKnownStartTime(a) }));
    },

    exportAll: () => days.exportAll(),
    clear: () => days.clear(),
  };
}

/** One logged session with its start instant (see `lastHardSession` in core). */
export interface RecentSession {
  startedAt: string;
  durationS: number | null;
  distanceKm: number | null;
  rpe: number | null;
  sport: string;
  /** false for a manual entry saved without a time */
  timeKnown: boolean;
}

export type PlanRepo = ReturnType<typeof createPlanRepo>;

/** Km dnia z wiersza planu. */
export const planDayKm = (row: Pick<PlanDayRow, "planned_distance_m">) => (row.planned_distance_m ?? 0) / 1000;

/** `description` is optional for callers that read fewer columns; without it the catalog name is shown as it is. */
type PlanDayHeadlineRow = Pick<PlanDayRow, "race_id" | "catalog_unit_id" | "title" | "planned_distance_m"> & Partial<Pick<PlanDayRow, "description" | "intensity">>;

/** Co pokazać na karcie dnia: zadanie na dziś jako główny tekst, katalog tylko jako mała etykieta. */
export interface PlanDayHeadline {
  /** główny tekst: skalowana rozpiska („11 km spokojnie”, „4×2 km”), nazwa startu albo same km dnia */
  text: string;
  /** km do pokazania obok tekstu; null, gdy tekst już zaczyna się od tych km albo dzień nie ma km */
  km: number | null;
  /** odwołanie do katalogu (kod, nazwa jednostki, adres `/katalog/[kod]`); null dla startu i dnia bez jednostki */
  catalog: { code: string; name: string | null; slug: string } | null;
}

/**
 * The day's own description, written by a person (usually the coach): "6×1 km po 4:05, przerwa 2 min". null when there
 * is none or it was generated: the catalog's text of the unit (the generator's text ends with it) or a day of a
 * level-based plan.
 */
export function planDayOwnText(row: Pick<PlanDayRow, "race_id" | "catalog_unit_id"> & Partial<Pick<PlanDayRow, "description" | "intensity">>): string | null {
  const text = row.description?.trim();
  if (!text || row.race_id !== null || isFittedDay(row.intensity)) return null;
  const code = catalogCodeFromId(row.catalog_unit_id);
  const unit = code ? getUnit(code) : undefined;
  return unit && text.endsWith(unit.description) ? null : text;
}

/**
 * Nagłówek karty dnia planu (web i mobile, także „Dziś”). Nie zestawia obok siebie skalowanego tytułu i nazwy
 * z katalogu („D1 11 km spokojnie” + „Wybieganie 16–18 km”): główny tekst to rozpiska na dziś, a nazwa katalogu
 * idzie do etykiety. Dzień z planu dopasowanego do poziomu ma własną rozpiskę, więc nazwy z katalogu („22 km z 8 km
 * @THM” przy 17 km z 3×2 km) nie pokazujemy wcale. Dzień dodany ręcznie (tytuł = nazwa jednostki) dostaje jako tekst same km.
 * The same goes for repetitions ("8×1 km" next to today's 3×1 km) in any plan.
 * With its own description (`planDayOwnText`) a unit named after numbers ("5×2 km") shows its category ("Próg"):
 * the numbers in the description are the valid ones.
 */
export function planDayHeadline(
  row: PlanDayHeadlineRow,
  raceName?: string | null,
): PlanDayHeadline {
  const km = planDayKm(row);
  const kmText = `${formatKm(km)} km`;
  const withKm = (text: string) => ({ text, km: km > 0 && !text.startsWith(kmText) ? km : null });
  const code = catalogCodeFromId(row.catalog_unit_id);
  if (row.race_id !== null && code === null) return { ...withKm(raceName ?? row.title ?? ""), catalog: null };
  const unit = code ? getUnit(code) : undefined;
  const title = row.title?.trim() || null;
  const scaled = title !== null && title !== unit?.name;
  const unitName = unit && /\d/.test(unit.name) && planDayOwnText(row) !== null ? UNIT_CATEGORIES[unit.category].name : unit?.name;
  const text = scaled ? title : km > 0 ? kmText : (unitName ?? code ?? "");
  // "3×1 km" for this day next to the catalog's "8×1 km" would be two versions of one session
  const ownPlan = isFittedDay(row.intensity) ? scaled || /\d/.test(unit?.name ?? "") : scaled && title.includes("×") && (unit?.name.includes("×") ?? false);
  const catalog = code ? { code, name: unitName && unitName !== text && !ownPlan ? unitName : null, slug: code.toLowerCase() } : null;
  return { ...withKm(text), catalog };
}

/** Name of the session alone, without its km: the scaled title, else the catalog name of the headline, else its text. */
export function planDayName(row: PlanDayHeadlineRow, raceName?: string | null): string {
  const head = planDayHeadline(row, raceName);
  const code = catalogCodeFromId(row.catalog_unit_id);
  const title = row.title?.trim();
  const scaled = title && title !== (code ? getUnit(code)?.name : undefined);
  return scaled ? title : (head.catalog?.name ?? head.text);
}

/**
 * One short line for a plan day, e.g. "Jutro: …" on Today (#2196): the headline text, its km when they are not in the
 * text yet, and the catalog name when the text is only the km ("10 km · Bieg spokojny").
 */
export function planDayLine(
  row: PlanDayHeadlineRow,
  raceName?: string | null,
): string {
  const head = planDayHeadline(row, raceName);
  const kmOnly = head.text === `${formatKm(planDayKm(row))} km`;
  const kmText = head.km !== null ? `${formatKm(head.km)} km` : null;
  const parts = [head.text, kmText !== null && !head.text.includes(kmText) ? kmText : null, kmOnly ? (head.catalog?.name ?? null) : null];
  return parts.filter((x): x is string => x !== null && x !== "").join(" · ");
}

/**
 * The row patch that saves one accepted plan-adaptation change; `null` for "keep" (nothing to save).
 * Shared by web and mobile so both write the same fields. `minimumTitle` is the localized title of a minimum session.
 */
export function adaptChangePatch(
  change: AdaptChange,
  row: Pick<PlanDayRow, "planned_distance_m" | "planned_duration_s"> & Partial<Pick<PlanDayRow, "catalog_unit_id" | "description" | "intensity">>,
  opts: { note: string | null; minimumTitle: string },
): RowPatch<PlanDayRow> | null {
  const athlete_note = opts.note;
  const meters = (km: number) => (km > 0 ? Math.round(km * 1000) : null);
  switch (change.action) {
    case "keep":
      return null;
    case "skip":
      return { status: "skipped", athlete_note };
    case "move":
      return { day: change.toDate, athlete_note };
    case "minimum":
      // the old description (reps, warm-up) does not fit a 10-minute session
      return {
        ...(change.unit ? { catalog_unit_id: catalogUnitId(change.unit) } : {}),
        title: opts.minimumTitle,
        description: null,
        planned_distance_m: null,
        planned_duration_s: change.durationS,
        intensity: easyPacesOnly(row.intensity, "E"),
        hr_limit: null,
        athlete_note,
      };
    case "ease":
      return {
        catalog_unit_id: catalogUnitId(change.unit),
        title: null,
        description: null,
        planned_distance_m: meters(change.distanceKm),
        planned_duration_s: change.durationS > 0 ? change.durationS : null,
        intensity: easyPacesOnly(row.intensity, "E"),
        hr_limit: null,
        athlete_note,
      };
    default: {
      // shorten: keep the old amount where the change gives none
      const amount = {
        planned_distance_m: meters(change.distanceKm) ?? row.planned_distance_m,
        planned_duration_s: change.durationS > 0 ? change.durationS : row.planned_duration_s,
        athlete_note,
      };
      const code = catalogCodeFromId(row.catalog_unit_id);
      const long = getUnit(code ?? "")?.category === "D";
      const easy = easyPacesOnly(row.intensity, long ? "L" : "E");
      // a day of a level-based plan with a hard part: the session stays when a shorter warm-up is enough,
      // otherwise (long runs too) it becomes a plain easy run, because the parts do not fit fewer km
      if (easy !== null && Object.keys(parseWorkKm(row.intensity)).length > 0) {
        const lessKm = ((row.planned_distance_m ?? 0) - (amount.planned_distance_m ?? 0)) / 1000;
        const description = change.distanceKm > 0 ? shortenWarmUp(row.description, lessKm) : null;
        if (description !== null) return { ...amount, description };
        return { ...amount, catalog_unit_id: catalogUnitId(long ? "D1" : "E1"), title: null, description: null, intensity: easy, hr_limit: null };
      }
      return { ...amount, title: null, intensity: easy };
    }
  }
}
