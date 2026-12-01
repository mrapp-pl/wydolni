// Cele: waga (schudnąć / przytyć / utrzymać), kroki dziennie, sen, km tygodniowo i czas na start.
// Walidacja bezpieczeństwa celów wagowych (tempo ≤ 1% masy/tydz., BMI docelowe ≥ 18,5, brak redukcji < 18 lat,
// dzienny cel nigdy poniżej max(BMR, TDEE − 600) — spójnie z nutrition.ts) i postęp celu.
// Komunikaty po polsku, bez języka medycznego: to wskazówki do dążenia do celu, nie ocena zdrowia.

import { MAX_DAILY_DEFICIT, MIN_AGE_FOR_DEFICIT } from "./nutrition";
import { round1 } from "./round";

export type GoalKind = "weight" | "steps" | "sleep" | "weeklyKm" | "raceTime";
export const GOAL_KINDS: readonly GoalKind[] = ["weight", "steps", "sleep", "weeklyKm", "raceTime"];

export type WeightDirection = "lose" | "gain" | "maintain";
export const WEIGHT_DIRECTIONS: readonly WeightDirection[] = ["lose", "gain", "maintain"];

/** Energia w 1 kg masy ciała (przybliżenie do prognoz). */
export const KCAL_PER_KG = 7700;

export const GOAL_LIMITS = {
  /** domyślne tempo redukcji: 0,5% masy ciała na tydzień */
  defaultLossRatePct: 0.5,
  /** domyślne tempo przybierania: 0,25% masy ciała na tydzień */
  defaultGainRatePct: 0.25,
  /** twardy limit tempa zmiany wagi */
  maxRatePct: 1,
  /** przy przybieraniu szybciej niż tyle rośnie głównie tkanka tłuszczowa — ostrzeżenie */
  gainWarnRatePct: 0.5,
  /** BMI docelowe nie niżej niż */
  minTargetBmi: 18.5,
  /** największa dzienna nadwyżka przy przybieraniu */
  maxDailySurplus: 500,
  /** utrzymanie: w normie, gdy trend mieści się w ± tyle kg od celu */
  maintainBandKg: 1,
  steps: { min: 1000, max: 40_000 },
  sleepHours: { min: 5, max: 11 },
  weeklyKm: { min: 1, max: 250 },
} as const;

/** Tempa do wyboru w formularzu (% masy ciała na tydzień). */
export const LOSS_RATE_OPTIONS = [0.25, 0.5, 0.75, 1] as const;
export const GAIN_RATE_OPTIONS = [0.25, 0.5] as const;

const pl1 = (v: number) => String(round1(v)).replace(".", ",");
const finitePositive = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/** BMI = masa / wzrost² (m). */
export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** Najniższa waga dla danego BMI przy wzroście (zaokrąglona w górę do 0,1 kg). */
export function minWeightForBmi(heightCm: number, minBmi: number = GOAL_LIMITS.minTargetBmi): number {
  const m = heightCm / 100;
  return Math.ceil(minBmi * m * m * 10 - 1e-9) / 10;
}

export type GoalIssueCode =
  | "INVALID_INPUT"
  | "UNDER_18_LOSS"
  | "CURRENT_BMI_LOW"
  | "TARGET_BMI_LOW"
  | "DIRECTION_MISMATCH"
  | "RATE_TOO_HIGH"
  | "GAIN_RATE_HIGH"
  | "DEFICIT_CAPPED"
  | "RAPID_LOSS"
  | "RAPID_GAIN";

export interface GoalIssue {
  code: GoalIssueCode;
  /** block = celu nie da się zapisać; warn = można, ale z ostrzeżeniem */
  severity: "block" | "warn";
  message: string;
}

export interface WeightGoalInput {
  direction: WeightDirection;
  /** aktualna waga (najlepiej z trendu, nie z jednego pomiaru) */
  currentKg: number;
  /** waga docelowa (utrzymanie: zwykle = aktualna) */
  targetKg: number;
  /** tempo w % masy ciała na tydzień; brak = domyślne dla kierunku */
  ratePctPerWeek?: number | null;
  heightCm: number;
  ageYears: number;
}

export interface WeightGoalCheck {
  ok: boolean;
  issues: GoalIssue[];
  /** tempo po uzupełnieniu domyślnego (0 dla utrzymania) */
  ratePctPerWeek: number;
  /** zmiana tygodniowa (kg): ujemna = spadek */
  weeklyChangeKg: number;
  /** wymagana dzienna zmiana energii przy tym tempie (kcal): ujemna = deficyt, dodatnia = nadwyżka */
  dailyKcalChange: number;
  /** najniższa dopuszczalna waga docelowa przy tym wzroście */
  minTargetKg: number;
}

/** Domyślne tempo dla kierunku (% masy na tydzień). */
export function defaultRatePct(direction: WeightDirection): number {
  if (direction === "lose") return GOAL_LIMITS.defaultLossRatePct;
  if (direction === "gain") return GOAL_LIMITS.defaultGainRatePct;
  return 0;
}

/** Sprawdza cel wagowy pod kątem bezpieczeństwa. Blokady: < 18 lat przy redukcji, BMI, kierunek, tempo > 1%. */
export function validateWeightGoal(input: WeightGoalInput): WeightGoalCheck {
  const issues: GoalIssue[] = [];
  const valid = finitePositive(input.currentKg) && finitePositive(input.targetKg) && finitePositive(input.heightCm);
  const minTargetKg = finitePositive(input.heightCm) ? minWeightForBmi(input.heightCm) : 0;
  const rate = input.direction === "maintain" ? 0 : (input.ratePctPerWeek ?? defaultRatePct(input.direction));

  if (!valid || !Number.isFinite(rate) || rate < 0) {
    issues.push({ code: "INVALID_INPUT", severity: "block", message: "Uzupełnij aktualną wagę, wagę docelową i wzrost." });
    return { ok: false, issues, ratePctPerWeek: 0, weeklyChangeKg: 0, dailyKcalChange: 0, minTargetKg };
  }

  if (input.direction === "lose") {
    if (input.ageYears < MIN_AGE_FOR_DEFICIT) {
      issues.push({
        code: "UNDER_18_LOSS",
        severity: "block",
        message: "Przed 18. rokiem życia nie ustawiamy celu redukcji wagi. Wybierz utrzymanie albo cel ruchu lub snu.",
      });
    }
    if (bmi(input.currentKg, input.heightCm) < GOAL_LIMITS.minTargetBmi) {
      issues.push({
        code: "CURRENT_BMI_LOW",
        severity: "block",
        message: "Twoja waga jest już poniżej zakresu, w którym ustawiamy cel redukcji. Wybierz utrzymanie albo przybieranie.",
      });
    }
    if (input.targetKg >= input.currentKg) {
      issues.push({ code: "DIRECTION_MISMATCH", severity: "block", message: "Przy celu „schudnąć” waga docelowa musi być niższa od aktualnej." });
    }
  }
  if (input.direction === "gain" && input.targetKg <= input.currentKg) {
    issues.push({ code: "DIRECTION_MISMATCH", severity: "block", message: "Przy celu „przytyć” waga docelowa musi być wyższa od aktualnej." });
  }
  if (input.direction !== "gain" && input.targetKg < minTargetKg) {
    issues.push({
      code: "TARGET_BMI_LOW",
      severity: "block",
      message: `Waga docelowa daje BMI ${pl1(bmi(input.targetKg, input.heightCm))} — poniżej 18,5. Najniższa waga docelowa przy Twoim wzroście to ${pl1(minTargetKg)} kg.`,
    });
  }
  if (rate > GOAL_LIMITS.maxRatePct) {
    issues.push({
      code: "RATE_TOO_HIGH",
      severity: "block",
      message: `Tempo powyżej 1% masy ciała na tydzień jest za szybkie. Wybierz najwyżej ${pl1(input.currentKg * 0.01)} kg na tydzień.`,
    });
  } else if (input.direction === "gain" && rate > GOAL_LIMITS.gainWarnRatePct) {
    issues.push({
      code: "GAIN_RATE_HIGH",
      severity: "warn",
      message: "Przy przybieraniu szybciej niż 0,5% masy na tydzień przybywa głównie tkanki tłuszczowej. Wolniejsze tempo daje lepszy efekt.",
    });
  }

  const sign = input.direction === "lose" ? -1 : input.direction === "gain" ? 1 : 0;
  const weeklyChangeKg = (sign * rate * input.currentKg) / 100;
  const dailyKcalChange = (weeklyChangeKg * KCAL_PER_KG) / 7;
  if (input.direction === "lose" && -dailyKcalChange > MAX_DAILY_DEFICIT && rate <= GOAL_LIMITS.maxRatePct) {
    issues.push({
      code: "DEFICIT_CAPPED",
      severity: "warn",
      message: `To tempo wymagałoby deficytu ${Math.round(-dailyKcalChange)} kcal dziennie. Liczymy z najwyżej ${MAX_DAILY_DEFICIT} kcal, więc cel zajmie trochę dłużej.`,
    });
  }

  return {
    ok: !issues.some((i) => i.severity === "block"),
    issues,
    ratePctPerWeek: rate,
    weeklyChangeKg,
    dailyKcalChange,
    minTargetKg,
  };
}

export interface DailyGoalTargetInput {
  direction: WeightDirection;
  /** zmiana energii z validateWeightGoal (ujemna = deficyt) */
  dailyKcalChange: number;
  tdee: number;
  bmr: number;
  ageYears: number;
  /** bezwzględny dolny próg kcal (MIN_DAILY_KCAL wg płci); bez niego podłogą jest BMR i TDEE − 600 */
  minKcal?: number;
}

export interface DailyGoalTarget {
  /** cel kcal na dzień (średnio) */
  kcal: number;
  /** zastosowana zmiana energii po limitach (ujemna = deficyt) */
  dailyKcalChange: number;
  /** zmiana wagi na tydzień przy zastosowanej zmianie energii (kg) */
  weeklyChangeKg: number;
  /** cel podniesiony przez dolny próg (BMR albo TDEE − 600) albo nadwyżka ograniczona */
  limited: boolean;
  /** który próg zadziałał */
  floor: "bmr" | "minKcal" | "maxDeficit" | "maxSurplus" | "under18" | null;
}

/**
 * Średni dzienny cel kcal dla celu wagowego. Nigdy poniżej max(BMR, progu 1200 / 1500 kcal, TDEE − 600); poniżej 18 lat bez deficytu
 * (cel = TDEE). W dni akcentu i długiego biegu deficyt i tak zdejmuje nutrition.ts (dayTarget) — tu średnia.
 */
export function dailyGoalTarget(input: DailyGoalTargetInput): DailyGoalTarget {
  const tdee = input.tdee;
  if (input.direction === "maintain" || input.dailyKcalChange === 0) {
    return { kcal: tdee, dailyKcalChange: 0, weeklyChangeKg: 0, limited: false, floor: null };
  }
  if (input.dailyKcalChange < 0) {
    if (input.ageYears < MIN_AGE_FOR_DEFICIT) {
      return { kcal: tdee, dailyKcalChange: 0, weeklyChangeKg: 0, limited: true, floor: "under18" };
    }
    const wanted = tdee + input.dailyKcalChange;
    const deficitFloor = tdee - MAX_DAILY_DEFICIT;
    const minKcal = input.minKcal ?? 0;
    const floorKcal = Math.max(input.bmr, minKcal, deficitFloor);
    const kcal = Math.max(wanted, floorKcal);
    const limited = kcal > wanted + 1e-9;
    const floor = !limited ? null : deficitFloor >= Math.max(input.bmr, minKcal) ? "maxDeficit" : minKcal > input.bmr ? "minKcal" : "bmr";
    // Gdy BMR > TDEE (dane wejściowe sprzeczne) — bez deficytu.
    const change = Math.min(0, kcal - tdee);
    return { kcal: tdee + change, dailyKcalChange: change, weeklyChangeKg: (change * 7) / KCAL_PER_KG, limited, floor };
  }
  const change = Math.min(input.dailyKcalChange, GOAL_LIMITS.maxDailySurplus);
  const limited = change < input.dailyKcalChange - 1e-9;
  return { kcal: tdee + change, dailyKcalChange: change, weeklyChangeKg: (change * 7) / KCAL_PER_KG, limited, floor: limited ? "maxSurplus" : null };
}

/** Ostrzeżenia z faktycznego trendu wagi: spadek > 1%/tydz., przybieranie > 0,5%/tydz. przy celu „przytyć”. */
export function weightChangeWarnings(input: { trendKgPerWeek: number | null; weightKg: number; direction?: WeightDirection | null }): GoalIssue[] {
  const { trendKgPerWeek, weightKg } = input;
  if (trendKgPerWeek === null || !Number.isFinite(trendKgPerWeek) || !finitePositive(weightKg)) return [];
  const pct = (trendKgPerWeek / weightKg) * 100;
  if (pct < -GOAL_LIMITS.maxRatePct) {
    return [
      {
        code: "RAPID_LOSS",
        severity: "warn",
        message: `Waga spada szybciej niż 1% masy ciała na tydzień (${pl1(-trendKgPerWeek)} kg/tydz.). Zjedz więcej — wolniejsze tempo łatwiej utrzymać, a trening i regeneracja na tym zyskają.`,
      },
    ];
  }
  if (input.direction === "gain" && pct > GOAL_LIMITS.gainWarnRatePct) {
    return [
      {
        code: "RAPID_GAIN",
        severity: "warn",
        message: `Waga rośnie szybciej niż 0,5% na tydzień (${pl1(trendKgPerWeek)} kg/tydz.). Zmniejsz nadwyżkę, żeby przybywało więcej mięśni niż tłuszczu.`,
      },
    ];
  }
  return [];
}

// --- postęp -------------------------------------------------------------------

export interface WeightProgress {
  /** 0–1, ile drogi od wagi startowej do docelowej już za Tobą */
  fraction: number;
  doneKg: number;
  remainingKg: number;
  reached: boolean;
}

/** Postęp celu wagowego (z wagi z trendu). Utrzymanie: „osiągnięty”, gdy trend mieści się w ± 1 kg. */
export function weightProgress(input: { direction: WeightDirection; startKg: number; targetKg: number; currentKg: number }): WeightProgress {
  const { direction, startKg, targetKg, currentKg } = input;
  if (direction === "maintain") {
    const off = Math.abs(currentKg - targetKg);
    const reached = off <= GOAL_LIMITS.maintainBandKg;
    return { fraction: reached ? 1 : 0, doneKg: 0, remainingKg: reached ? 0 : round1(off - GOAL_LIMITS.maintainBandKg), reached };
  }
  const sign = direction === "lose" ? -1 : 1;
  const total = (targetKg - startKg) * sign;
  const done = (currentKg - startKg) * sign;
  const remaining = Math.max(0, (targetKg - currentKg) * sign);
  const fraction = total > 0 ? Math.min(1, Math.max(0, done / total)) : 1;
  return { fraction, doneKg: round1(Math.max(0, done)), remainingKg: round1(remaining), reached: remaining <= 0.05 };
}

export interface DailyGoalProgress {
  /** średnia z dni z pomiarem */
  average: number | null;
  /** dni z wartością ≥ celu */
  daysHit: number;
  daysLogged: number;
  /** średnia / cel (0–1) */
  fraction: number;
}

/** Postęp celu dziennego (kroki, sen w godzinach) z ostatnich dni; null = brak pomiaru. */
export function dailyGoalProgress(values: (number | null | undefined)[], target: number): DailyGoalProgress {
  const logged = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (logged.length === 0 || !(target > 0)) return { average: null, daysHit: 0, daysLogged: 0, fraction: 0 };
  const average = logged.reduce((a, b) => a + b, 0) / logged.length;
  return { average, daysHit: logged.filter((v) => v >= target).length, daysLogged: logged.length, fraction: Math.min(1, average / target) };
}

/** Postęp celu km na tydzień. */
export function weeklyKmProgress(doneKm: number, targetKm: number): { doneKm: number; remainingKm: number; fraction: number } {
  const done = Math.max(0, doneKm);
  return { doneKm: done, remainingKm: Math.max(0, targetKm - done), fraction: targetKm > 0 ? Math.min(1, done / targetKm) : 0 };
}

/** Cel czasu na start względem prognozy: ujemna luka = prognoza szybsza od celu. */
export function raceGoalGap(targetSeconds: number, predictedSeconds: number | null): { gapS: number | null; onTrack: boolean | null } {
  if (predictedSeconds === null || !finitePositive(predictedSeconds) || !finitePositive(targetSeconds)) return { gapS: null, onTrack: null };
  const gapS = Math.round(predictedSeconds - targetSeconds);
  return { gapS, onTrack: gapS <= 0 };
}

/** Walidacja celów niewagowych: zakresy z GOAL_LIMITS. Null = w porządku. */
export function validateSimpleGoal(kind: Exclude<GoalKind, "weight">, value: number): GoalIssue | null {
  const bad = (message: string): GoalIssue => ({ code: "INVALID_INPUT", severity: "block", message });
  if (!Number.isFinite(value) || value <= 0) return bad("Wpisz wartość celu.");
  switch (kind) {
    case "steps":
      return value < GOAL_LIMITS.steps.min || value > GOAL_LIMITS.steps.max
        ? bad(`Cel kroków wpisz w zakresie ${GOAL_LIMITS.steps.min}–${GOAL_LIMITS.steps.max}.`)
        : null;
    case "sleep":
      return value < GOAL_LIMITS.sleepHours.min || value > GOAL_LIMITS.sleepHours.max
        ? bad(`Cel snu wpisz w zakresie ${GOAL_LIMITS.sleepHours.min}–${GOAL_LIMITS.sleepHours.max} h.`)
        : null;
    case "weeklyKm":
      return value < GOAL_LIMITS.weeklyKm.min || value > GOAL_LIMITS.weeklyKm.max
        ? bad(`Cel km wpisz w zakresie ${GOAL_LIMITS.weeklyKm.min}–${GOAL_LIMITS.weeklyKm.max} km.`)
        : null;
    case "raceTime":
      return null;
  }
}
