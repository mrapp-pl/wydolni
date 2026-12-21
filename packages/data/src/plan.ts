// Plan treningowy (tabela plan_days) w trybie lokalnym + odczyt wykonania z dziennika (kolekcja activities,
// jeśli istnieje — prowadzi ją moduł dziennika; tu tylko czytamy). Liczenie (generator, reguły) w @wydolni/core.

import { getUnit } from "@wydolni/core/catalog";
import type { AdaptChange } from "@wydolni/core/plan-adapt";
import type { PlanDayEntry } from "@wydolni/core/meals";
import { formatKm } from "@wydolni/core/plan-week";
import type { Tables } from "@wydolni/db";
import { type CollectionOptions, type NewRow, type RowPatch, localCollection } from "./collection";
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

const byDay = (a: PlanDayRow, b: PlanDayRow) =>
  a.day.localeCompare(b.day) || a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);

/** Wykonanie z dziennika dla jednego dnia (suma biegów). */
export interface ExecutedDay {
  date: string;
  distanceKm: number;
  durationS: number;
  count: number;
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
}

const RUN_SPORTS: ReadonlySet<ActivityRow["sport"]> = new Set(["run", "trail_run", "treadmill"]);

export function createPlanRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const days = localCollection<PlanDayRow>(store, "plan_days", options);
  // Tylko odczyt: kolekcję zapisuje moduł dziennika (ten sam magazyn i prefiks).
  const activities = localCollection<ActivityRow & { catalog_unit_code?: string | null }>(store, "activities", options);

  async function listRange(from: string, to: string): Promise<PlanDayRow[]> {
    return (await days.list((d) => d.user_id === LOCAL_USER_ID && d.day >= from && d.day <= to)).sort(byDay);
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

    update(id: string, patch: RowPatch<PlanDayRow>): Promise<PlanDayRow> {
      return days.update(id, { ...patch, updated_by: LOCAL_USER_ID });
    },

    setStatus(id: string, status: PlanDayStatus): Promise<PlanDayRow> {
      return days.update(id, { status, updated_by: LOCAL_USER_ID });
    },

    remove(id: string): Promise<void> {
      return days.remove(id);
    },

    /**
     * Wstawia nowy blok w okresie [from, to]: usuwa tylko dni ze statusem „plan” (zrobione, zmienione
     * i pominięte zostają), a nowych dni nie wstawia tam, gdzie został dzień z innym statusem.
     */
    async replacePlanned(from: string, to: string, inputs: PlanDayInput[]): Promise<{ removed: number; added: number }> {
      const existing = await listRange(from, to);
      const toRemove = existing.filter((d) => d.status === "planned");
      for (const d of toRemove) await days.remove(d.id);
      const kept = new Set(existing.filter((d) => d.status !== "planned").map((d) => d.day));
      let added = 0;
      for (const input of inputs) {
        if (input.day < from || input.day > to || kept.has(input.day)) continue;
        await days.insert(newPlanDay(input));
        added += 1;
      }
      return { removed: toRemove.length, added };
    },

    /** Biegi z dziennika w okresie, zsumowane po dniu (plan vs wykonanie). Brak dziennika = pusta lista. */
    async executed(from: string, to: string): Promise<ExecutedDay[]> {
      const rows = await activities.list(
        (a) => a.user_id === LOCAL_USER_ID && a.local_date >= from && a.local_date <= to && RUN_SPORTS.has(a.sport),
      );
      const map = new Map<string, ExecutedDay>();
      for (const a of rows) {
        const e = map.get(a.local_date) ?? { date: a.local_date, distanceKm: 0, durationS: 0, count: 0 };
        e.distanceKm += (a.distance_m ?? 0) / 1000;
        e.durationS += a.duration_s ?? 0;
        e.count += 1;
        map.set(a.local_date, e);
      }
      return [...map.values()]
        .map((e) => ({ ...e, distanceKm: round2(e.distanceKm) }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },

    /** Biegi z dziennika jako osobne wpisy (bez sumowania po dniu). */
    async executedRuns(from: string, to: string): Promise<ExecutedRun[]> {
      const rows = await activities.list(
        (a) => a.user_id === LOCAL_USER_ID && a.local_date >= from && a.local_date <= to && RUN_SPORTS.has(a.sport),
      );
      return rows
        .map((a) => ({ date: a.local_date, distanceKm: (a.distance_m ?? 0) / 1000, durationS: a.duration_s ?? 0, source: a.source ?? null, rpe: a.rpe ?? null, unitCode: a.catalog_unit_code ?? null }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },

    exportAll: () => days.exportAll(),
    clear: () => days.clear(),
  };
}

export type PlanRepo = ReturnType<typeof createPlanRepo>;

/** Km dnia z wiersza planu. */
export const planDayKm = (row: Pick<PlanDayRow, "planned_distance_m">) => (row.planned_distance_m ?? 0) / 1000;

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
 * Nagłówek karty dnia planu (web i mobile, także „Dziś”). Nie zestawia obok siebie skalowanego tytułu i nazwy
 * z katalogu („D1 11 km spokojnie” + „Wybieganie 16–18 km”): główny tekst to rozpiska na dziś, a nazwa katalogu
 * idzie do etykiety. Dzień dodany ręcznie (tytuł = nazwa jednostki) dostaje jako tekst same km.
 */
export function planDayHeadline(
  row: Pick<PlanDayRow, "race_id" | "catalog_unit_id" | "title" | "planned_distance_m">,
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
  const text = scaled ? title : km > 0 ? kmText : (unit?.name ?? code ?? "");
  const catalog = code ? { code, name: unit && unit.name !== text ? unit.name : null, slug: code.toLowerCase() } : null;
  return { ...withKm(text), catalog };
}

/**
 * One short line for a plan day, e.g. "Jutro: …" on Today (#2196): the headline text, its km when they are not in the
 * text yet, and the catalog name when the text is only the km ("10 km · Bieg spokojny").
 */
export function planDayLine(
  row: Pick<PlanDayRow, "race_id" | "catalog_unit_id" | "title" | "planned_distance_m">,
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
  row: Pick<PlanDayRow, "planned_distance_m" | "planned_duration_s">,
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
        intensity: null,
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
        intensity: null,
        hr_limit: null,
        athlete_note,
      };
    default:
      // shorten: keep the old amount where the change gives none
      return {
        title: null,
        planned_distance_m: meters(change.distanceKm) ?? row.planned_distance_m,
        planned_duration_s: change.durationS > 0 ? change.durationS : row.planned_duration_s,
        intensity: null,
        athlete_note,
      };
  }
}
