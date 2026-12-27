// „Czy wsparłem dni, które się liczą”: zapisane węglowodany i białko vs potrzeby dni ciężkich (akcent, długi, start).
// Zwraca tylko dane i kody powodów — tekst pisze interfejs. Dzień bez zapisów to `unknown`, nigdy `low`
// (nie wiemy, co zjedzono — nie oceniamy). Cele pochodzą z `dayTarget(...).macros` (`fuelTargetFromMacros`).

import type { DayKind } from "./meals";

/** Dni, które oceniamy; reszta (wolny, spokojny, brak typu) jest pomijana. */
export const FUEL_CHECK_KINDS: readonly DayKind[] = ["quality", "long", "race"];

/** Poniżej tej części celu uznajemy zapis za niski (`low`). */
export const FUEL_LOW_BELOW = 0.8;

export type FuelStatus = "ok" | "low" | "none" | "unknown";

export interface FuelTarget {
  /** dolna granica węglowodanów dnia (g) — `macros.carbsRangeG.min` */
  carbsMinG: number;
  /** białko dnia (g) — `macros.proteinG` */
  proteinG: number;
}

export interface FuelLogged {
  kcal: number;
  carbsG: number | null;
  proteinG: number | null;
}

export interface FuelDayInput {
  /** `YYYY-MM-DD` */
  day: string;
  kind: DayKind | null;
  /** zapisane na ten dzień; null / brak posiłków = nie logowano */
  logged: FuelLogged | null;
  target: FuelTarget;
  /** a strength session was done that day (strength module on) */
  strength?: boolean;
}

export interface FuelNutrientResult {
  status: FuelStatus;
  targetG: number;
  loggedG: number | null;
  /** ile g brakuje do celu (0 gdy ok albo nieznane) */
  gapG: number;
}

export interface FuelDayResult {
  day: string;
  kind: DayKind;
  carbs: FuelNutrientResult;
  protein: FuelNutrientResult;
  /** kody powodów, np. `carbs-low`, `protein-low`, `carbs-none`, `not-logged` */
  reasons: string[];
  /** a strength session on the same day as the hard run */
  strength: boolean;
}

/** A strength day without a hard run: only protein is judged against the day's existing target, carbs stay neutral. */
export interface StrengthFuelDay {
  day: string;
  protein: FuelNutrientResult;
}

export interface FuelWeek {
  days: FuelDayResult[];
  /** dni ciężkie z zapisem (ok + low + none) */
  assessed: number;
  /** dni ciężkie, w których węglowodany albo białko są `low` */
  lowDays: number;
  unknownDays: number;
  /** strength days without a hard run, counted apart from the hard days above */
  strengthDays: StrengthFuelDay[];
}

export function fuelTargetFromMacros(macros: { carbsRangeG: { min: number }; proteinG: number }): FuelTarget {
  return { carbsMinG: macros.carbsRangeG.min, proteinG: macros.proteinG };
}

function nutrient(value: number | null, target: number): FuelNutrientResult {
  const targetG = Math.max(0, target);
  if (value === null || !Number.isFinite(value) || value <= 0) return { status: "none", targetG, loggedG: value ?? null, gapG: targetG };
  const ok = value >= targetG * FUEL_LOW_BELOW;
  return { status: ok ? "ok" : "low", targetG, loggedG: value, gapG: ok ? 0 : Math.round((targetG - value) * 10) / 10 };
}

const UNKNOWN = (targetG: number): FuelNutrientResult => ({ status: "unknown", targetG: Math.max(0, targetG), loggedG: null, gapG: 0 });

export function fuelCheck(days: readonly FuelDayInput[]): FuelWeek {
  const results: FuelDayResult[] = [];
  const strengthDays: StrengthFuelDay[] = [];
  for (const d of days) {
    const strength = d.strength === true;
    const logged = d.logged !== null && Number.isFinite(d.logged.kcal) && d.logged.kcal > 0 ? d.logged : null;
    if (d.kind === null || !FUEL_CHECK_KINDS.includes(d.kind)) {
      if (strength) strengthDays.push({ day: d.day, protein: logged ? nutrient(logged.proteinG, d.target.proteinG) : UNKNOWN(d.target.proteinG) });
      continue;
    }
    if (!logged) {
      results.push({ day: d.day, kind: d.kind, carbs: UNKNOWN(d.target.carbsMinG), protein: UNKNOWN(d.target.proteinG), reasons: ["not-logged"], strength });
      continue;
    }
    const carbs = nutrient(logged.carbsG, d.target.carbsMinG);
    const protein = nutrient(logged.proteinG, d.target.proteinG);
    results.push({
      day: d.day,
      kind: d.kind,
      carbs,
      protein,
      reasons: [
        ...(carbs.status === "ok" ? [] : [`carbs-${carbs.status}`]),
        ...(protein.status === "ok" ? [] : [`protein-${protein.status}`]),
      ],
      strength,
    });
  }
  const unknownDays = results.filter((r) => r.carbs.status === "unknown").length;
  return {
    days: results,
    assessed: results.length - unknownDays,
    lowDays: results.filter((r) => r.carbs.status === "low" || r.protein.status === "low").length,
    unknownDays,
    strengthDays,
  };
}

/** One assessed hard day, flattened for display (unknown days are left out — nothing to say about them). */
export interface FuelRow {
  day: string;
  kind: DayKind;
  /** worst of the two nutrients: low > none > ok */
  status: "ok" | "low" | "none";
  carbs: { loggedG: number | null; targetG: number };
  protein: { loggedG: number | null; targetG: number };
  /** nutrients to nudge about (low or not logged), in display order */
  hints: Array<"carbs" | "protein">;
  /** a strength session on the same day */
  strength: boolean;
}

/** Rows for the weekly "fuel for hard days" line. Empty when no hard day has any logging. */
export function fuelRows(week: FuelWeek): FuelRow[] {
  const rows: FuelRow[] = [];
  for (const d of week.days) {
    if (d.carbs.status === "unknown") continue;
    const parts = [d.carbs.status, d.protein.status];
    const status = parts.includes("low") ? "low" : parts.includes("none") ? "none" : "ok";
    const hints: Array<"carbs" | "protein"> = [];
    if (d.carbs.status !== "ok") hints.push("carbs");
    if (d.protein.status !== "ok") hints.push("protein");
    rows.push({
      day: d.day,
      kind: d.kind,
      status,
      carbs: { loggedG: d.carbs.loggedG, targetG: d.carbs.targetG },
      protein: { loggedG: d.protein.loggedG, targetG: d.protein.targetG },
      hints,
      strength: d.strength,
    });
  }
  return rows;
}

/** One assessed strength day (no hard run that day): protein only. */
export interface StrengthFuelRow {
  day: string;
  status: "ok" | "low" | "none";
  protein: { loggedG: number | null; targetG: number };
}

/** Rows for strength days with logged food; a day without any entry has nothing to say and is left out. */
export function strengthFuelRows(week: FuelWeek): StrengthFuelRow[] {
  return week.strengthDays.flatMap(({ day, protein: p }) => (p.status === "unknown" ? [] : [{ day, status: p.status, protein: { loggedG: p.loggedG, targetG: p.targetG } }]));
}

/** Which single hint line to show under the rows (i18n key suffix under `nutrition.weekSummary.fuel`). */
export function fuelHintKey(rows: readonly FuelRow[]): "allOk" | "hintCarbs" | "hintProtein" | "hintBoth" {
  const carbs = rows.some((r) => r.hints.includes("carbs"));
  const protein = rows.some((r) => r.hints.includes("protein"));
  return carbs && protein ? "hintBoth" : carbs ? "hintCarbs" : protein ? "hintProtein" : "allOk";
}

export interface FuelHintDay {
  kind: DayKind | null;
  target: FuelTarget;
}

export interface FuelHint {
  /** which key session the hint is about */
  when: "today" | "tomorrow";
  kind: DayKind;
  /** carbs logged today so far (g), compared with the lower bound of the key day's carb target */
  carbsLoggedG: number;
  carbsTargetG: number;
  /** g still missing to the target (0 once reached) */
  gapG: number;
  /** `low` only when today is the key day and logged carbs are under `FUEL_LOW_BELOW` of the target */
  status: "ok" | "low";
}

/**
 * One-line "fuel for the key session" hint for the nutrition day screen. Shown only when today or tomorrow is a
 * quality, long or race day AND something is logged today (no logging = we do not know, so we say nothing).
 * Today's key session wins over tomorrow's. Numbers only; the text belongs to the UI.
 */
export function fuelHint(input: { today: FuelHintDay & { logged: FuelLogged | null }; tomorrow: FuelHintDay | null }): FuelHint | null {
  const { today, tomorrow } = input;
  const logged = today.logged;
  if (logged === null || !Number.isFinite(logged.kcal) || logged.kcal <= 0) return null;
  const carbs = logged.carbsG !== null && Number.isFinite(logged.carbsG) && logged.carbsG > 0 ? logged.carbsG : 0;
  const pick = today.kind !== null && FUEL_CHECK_KINDS.includes(today.kind) ? { when: "today" as const, day: today } : tomorrow?.kind != null && FUEL_CHECK_KINDS.includes(tomorrow.kind) ? { when: "tomorrow" as const, day: tomorrow } : null;
  if (!pick || pick.day.kind === null) return null;
  const carbsTargetG = Math.max(0, pick.day.target.carbsMinG);
  if (carbsTargetG === 0) return null;
  const rounded = Math.round(carbs * 10) / 10;
  return {
    when: pick.when,
    kind: pick.day.kind,
    carbsLoggedG: rounded,
    carbsTargetG,
    gapG: Math.max(0, Math.round((carbsTargetG - carbs) * 10) / 10),
    status: pick.when === "today" && carbs < carbsTargetG * FUEL_LOW_BELOW ? "low" : "ok",
  };
}
