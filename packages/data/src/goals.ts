// Cele w trybie lokalnym (tabela `goals`): jeden aktywny cel danego rodzaju, poprzedni trafia do archiwum.
// Bezpieczeństwo celu wagowego sprawdza @wydolni/core (validateWeightGoal) — repozytorium odrzuca cel, którego
// core nie przepuszcza (druga linia obrony obok formularza). Dane zdrowotne — nigdy publicznie.

import { type GoalIssue, type GoalKind, type WeightDirection, validateSimpleGoal, validateWeightGoal } from "@wydolni/core/goals";
import type { Tables } from "@wydolni/db";
import { type CollectionOptions, localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { RaceRow } from "./races";
import type { KeyValueStore } from "./store";
import { round2 } from "@wydolni/core/round";

export type GoalRow = Tables<"goals">;
export type GoalStatus = "active" | "achieved" | "archived";

/** Rodzaj celu w core ↔ wartość kolumny `goals.kind`. */
export const GOAL_KIND_DB: Record<GoalKind, string> = {
  weight: "weight",
  steps: "steps",
  sleep: "sleep",
  weeklyKm: "weekly_km",
  raceTime: "race_time",
};

export function goalKindOf(row: Pick<GoalRow, "kind">): GoalKind | null {
  const found = (Object.entries(GOAL_KIND_DB) as [GoalKind, string][]).find(([, db]) => db === row.kind);
  return found ? found[0] : null;
}

export function directionOf(row: Pick<GoalRow, "direction">): WeightDirection | null {
  return row.direction === "lose" || row.direction === "gain" || row.direction === "maintain" ? row.direction : null;
}

/** Cel odrzucony przez walidację core (komunikaty po polsku w `issues`). */
export class GoalValidationError extends Error {
  constructor(readonly issues: GoalIssue[]) {
    super(issues.map((i) => i.message).join(" "));
    this.name = "GoalValidationError";
  }
}

export interface WeightGoalSave {
  direction: WeightDirection;
  /** waga startowa = aktualna z trendu */
  startKg: number;
  targetKg: number;
  ratePctPerWeek: number | null;
  heightCm: number;
  ageYears: number;
  startDate: string;
  note?: string | null;
}

export interface SimpleGoalSave {
  kind: Exclude<GoalKind, "weight">;
  /** kroki / godziny snu / km / sekundy */
  target: number;
  startDate: string;
  raceId?: string | null;
}

// --- typ użytkownika (pole profilu dodaje F2-1) -------------------------------------

export type UserType = "runner" | "lifestyle" | "both";

/**
 * Typ użytkownika z profilu: `user_type` (onboarding F2-1). Dopóki profil nie ma tego pola — „oba”
 * (dotychczasowy widok biegacza + karty celu i bilansu).
 */
export function userTypeFrom(profile: object | null | undefined): UserType {
  const value = profile ? (profile as { user_type?: unknown }).user_type : undefined;
  return value === "runner" || value === "lifestyle" || value === "both" ? value : "both";
}

const mine = (row: GoalRow) => row.user_id === LOCAL_USER_ID;
const newestFirst = (a: GoalRow, b: GoalRow) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id);

export function createGoalsRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const goals = localCollection<GoalRow>(store, "goals", options);

  async function active(): Promise<GoalRow[]> {
    return (await goals.list((g) => mine(g) && g.status === "active")).sort(newestFirst);
  }

  async function archiveActive(kind: GoalKind) {
    for (const g of await active()) if (g.kind === GOAL_KIND_DB[kind]) await goals.update(g.id, { status: "archived" });
  }

  return {
    goals,

    active,

    async activeOf(kind: GoalKind): Promise<GoalRow | null> {
      return (await active()).find((g) => g.kind === GOAL_KIND_DB[kind]) ?? null;
    },

    /** Wszystkie cele (także archiwalne), najnowsze pierwsze. */
    async history(): Promise<GoalRow[]> {
      return (await goals.list(mine)).sort(newestFirst);
    },

    /** Nowy cel wagowy (poprzedni aktywny → archiwum). Rzuca GoalValidationError, gdy core go blokuje. */
    async saveWeight(input: WeightGoalSave): Promise<GoalRow> {
      const check = validateWeightGoal({
        direction: input.direction,
        currentKg: input.startKg,
        targetKg: input.targetKg,
        ratePctPerWeek: input.ratePctPerWeek,
        heightCm: input.heightCm,
        ageYears: input.ageYears,
      });
      if (!check.ok) throw new GoalValidationError(check.issues.filter((i) => i.severity === "block"));
      await archiveActive("weight");
      return goals.insert({
        user_id: LOCAL_USER_ID,
        kind: "weight",
        direction: input.direction,
        start_value: round2(input.startKg),
        target_value: round2(input.targetKg),
        rate_pct_per_week: check.ratePctPerWeek,
        start_date: input.startDate,
        race_id: null,
        status: "active",
        note: input.note ?? null,
      });
    },

    /** Nowy cel kroków, snu, km tygodniowo albo czasu na start (poprzedni aktywny tego rodzaju → archiwum). */
    async saveSimple(input: SimpleGoalSave): Promise<GoalRow> {
      const issue = validateSimpleGoal(input.kind, input.target);
      if (issue) throw new GoalValidationError([issue]);
      await archiveActive(input.kind);
      return goals.insert({
        user_id: LOCAL_USER_ID,
        kind: GOAL_KIND_DB[input.kind],
        direction: null,
        start_value: null,
        target_value: round2(input.target),
        rate_pct_per_week: null,
        start_date: input.startDate,
        race_id: input.kind === "raceTime" ? (input.raceId ?? null) : null,
        status: "active",
        note: null,
      });
    },

    setStatus(id: string, status: GoalStatus) {
      return goals.update(id, { status });
    },

    remove(id: string) {
      return goals.remove(id);
    },

    exportAll() {
      return goals.exportAll();
    },

    clear() {
      return goals.clear();
    },
  };
}

/** Aktywny cel „Czas na start” dla tego startu (s) z Celów; null = nie ma takiego celu. */
export function raceGoalS(raceId: string, active: readonly GoalRow[]): number | null {
  const goal = active.find((g) => g.kind === GOAL_KIND_DB.raceTime && g.race_id === raceId);
  return goal && goal.target_value > 0 ? Math.round(goal.target_value) : null;
}

/**
 * Czas docelowy, który biegacz sam wpisał dla startu (s): z formularza startu albo z celu „Czas na start”.
 * Null = brak celu; prognozy tu nie ma.
 */
export function raceTargetS(race: Pick<RaceRow, "id" | "goal_time_s">, active: readonly GoalRow[]): number | null {
  if (race.goal_time_s && race.goal_time_s > 0) return race.goal_time_s;
  return raceGoalS(race.id, active);
}

export type GoalsRepo = ReturnType<typeof createGoalsRepo>;
