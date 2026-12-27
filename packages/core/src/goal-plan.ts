// Plan celu wagowego w jednym wywołaniu (web, mobile i „Dziś” liczą to samo): waga z trendu, adaptacyjne TDEE
// (z danych, a przy ich braku ze wzoru), walidacja bezpieczeństwa, średni cel kcal na dzień, prognoza daty
// i ostrzeżenia z faktycznego trendu. Ekrany tylko wyświetlają wynik.

import { type AdaptiveTdee, type EnergyDay, type GoalEnergyForecast, adaptiveTdee, goalForecast, weightTrendSeries } from "./adaptive-tdee";
import { addDays } from "./calendar";
import { withoutOpenDay } from "./local-day";
import {
  GOAL_LIMITS,
  KCAL_PER_KG,
  type DailyGoalTarget,
  type GoalIssue,
  type WeightDirection,
  type WeightGoalCheck,
  type WeightProgress,
  dailyGoalTarget,
  validateWeightGoal,
  weightChangeWarnings,
  weightProgress,
} from "./goals";
import { MIN_DAILY_KCAL, type Sex, bmrMifflin, dailyEnergy } from "./nutrition";

export interface PlanDay extends EnergyDay {
  steps?: number | null;
}

export interface PlanBody {
  sex: Sex;
  heightCm: number;
  ageYears: number;
}

export interface WeightGoalSpec {
  direction: WeightDirection;
  startKg: number;
  targetKg: number;
  ratePctPerWeek: number | null;
}

export interface EnergyPicture {
  /** waga z trendu (EMA) na dziś; null = brak pomiarów */
  currentKg: number | null;
  /** ostatni pomiar (do podpisu „ostatni pomiar”) */
  lastWeighIn: { day: string; kg: number } | null;
  tdee: AdaptiveTdee;
  bmr: number | null;
  /** średnie spożycie z ostatnich 7 dni z wpisem */
  intakeAvg7: number | null;
}

/** Tempo, które realnie wychodzi z celów dnia w Żywieniu (dni bez deficytu, progi kalorii i węglowodanów). */
export interface RealisticPace {
  /** średni deficyt dnia w tygodniu z celów dnia, kcal */
  deficitPerDay: number;
  /** średni deficyt zakładany przez tempo celu, kcal */
  plannedDeficitPerDay: number;
  /** zmiana wagi na tydzień przy realnym deficycie (ujemna albo 0) */
  weeklyChangeKg: number;
}

export interface WeightGoalPlan extends EnergyPicture {
  check: WeightGoalCheck | null;
  target: DailyGoalTarget | null;
  /** null = brak danych tygodnia, cel inny niż „schudnąć” albo cel zablokowany — prognoza liczy się wtedy z planu */
  realistic: RealisticPace | null;
  forecast: GoalEnergyForecast | null;
  progress: WeightProgress | null;
  /** ostrzeżenia z walidacji (warn) i z faktycznego trendu */
  warnings: GoalIssue[];
}

const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

/**
 * Średnia kroków z ostatnich `windowDays` dni z wpisem (kończących się na `today`) — do szacunku zapotrzebowania
 * w dni bez wpisu. null = brak wpisów w oknie.
 */
export function recentAverageSteps(days: readonly { day: string; steps?: number | null }[], today: string, windowDays = 14): number | null {
  const from = addDays(today, -(windowDays - 1));
  return avg(days.filter((d) => d.day >= from && d.day <= today && has(d.steps)).map((d) => d.steps as number));
}

/** Waga z trendu, TDEE (adaptacyjne albo ze wzoru) i BMR na `today`. */
export function energyPicture(days: PlanDay[], body: PlanBody | null, today: string): EnergyPicture {
  const past = withoutOpenDay(days.filter((d) => d.day <= today), today);
  const series = weightTrendSeries(past);
  const currentKg = series.length > 0 ? (series[series.length - 1]!.trendKg ?? null) : null;
  const weighIns = past.filter((d) => has(d.weightKg)).sort((a, b) => a.day.localeCompare(b.day));
  const lastWeighIn = weighIns.length > 0 ? { day: weighIns[weighIns.length - 1]!.day, kg: weighIns[weighIns.length - 1]!.weightKg as number } : null;

  const steps = recentAverageSteps(past, today);
  const profile = body && currentKg !== null ? { weightKg: currentKg, heightCm: body.heightCm, ageYears: body.ageYears, sex: body.sex } : null;
  const formula = profile ? dailyEnergy(profile, { steps: steps ?? 0 }).tdee : null;
  const bmr = profile ? bmrMifflin(profile) : null;

  const from7 = addDays(today, -6);
  const intakeAvg7 = avg(past.filter((d) => d.day >= from7 && has(d.intakeKcal) && d.intakeKcal > 0).map((d) => d.intakeKcal as number));
  return { currentKg, lastWeighIn, tdee: adaptiveTdee(past, { end: today, formulaTdee: formula }), bmr, intakeAvg7 };
}

export interface WeightGoalPlanInput {
  goal: WeightGoalSpec;
  days: PlanDay[];
  body: PlanBody | null;
  today: string;
  /**
   * Średni deficyt dnia, który w bieżącym tygodniu wychodzi z celów dnia w Żywieniu (po dniach bez deficytu,
   * przenoszeniu i progach). Gdy jest, prognoza „przy celu kalorii” dla celu „schudnąć” liczy się z niego, a nie
   * z pełnej średniej z tempa celu (decyzja właściciela 2026-11-12). null albo brak = prognoza z planu.
   */
  weekDeficit?: number | null;
}

/** Pełny plan celu wagowego. Bez profilu (płeć, wzrost, wiek) albo pomiaru wagi — tylko obraz energii. */
export function weightGoalPlan(input: WeightGoalPlanInput): WeightGoalPlan {
  const picture = energyPicture(input.days, input.body, input.today);
  const { goal, body, today } = input;
  if (!body || picture.currentKg === null) {
    return { ...picture, check: null, target: null, realistic: null, forecast: null, progress: null, warnings: [] };
  }
  const currentKg = picture.currentKg;
  const check = validateWeightGoal({
    direction: goal.direction,
    currentKg,
    targetKg: goal.targetKg,
    ratePctPerWeek: goal.ratePctPerWeek,
    heightCm: body.heightCm,
    ageYears: body.ageYears,
  });
  const target =
    picture.tdee.tdee !== null && picture.bmr !== null
      ? dailyGoalTarget({
          direction: goal.direction,
          dailyKcalChange: check.dailyKcalChange,
          tdee: picture.tdee.tdee,
          bmr: picture.bmr,
          ageYears: body.ageYears,
          minKcal: MIN_DAILY_KCAL[body.sex],
        })
      : null;
  // Realne tempo: nie więcej niż średni cel po limitach z tego ekranu (TDEE − 600, BMR, 1200 / 1500 kcal).
  const plannedDeficit = goal.direction === "lose" && check.ok ? Math.max(0, -check.dailyKcalChange) : 0;
  const limitedDeficit = target ? Math.max(0, -target.dailyKcalChange) : plannedDeficit;
  const realistic: RealisticPace | null =
    plannedDeficit > 0 && has(input.weekDeficit)
      ? (() => {
          const deficitPerDay = Math.min(Math.max(0, input.weekDeficit), limitedDeficit);
          return { deficitPerDay, plannedDeficitPerDay: plannedDeficit, weeklyChangeKg: deficitPerDay > 0 ? (-deficitPerDay * 7) / KCAL_PER_KG : 0 };
        })()
      : null;
  const forecast = goalForecast({
    direction: goal.direction,
    currentKg,
    targetKg: goal.targetKg,
    plannedWeeklyChangeKg: realistic ? realistic.weeklyChangeKg : (target?.weeklyChangeKg ?? check.weeklyChangeKg),
    trendKgPerWeek: picture.tdee.trendKgPerWeek,
    today,
  });
  const warnings = [
    // Walidacja celu, który już jest zapisany: blokady (np. cel stał się zbyt niski) pokazujemy jako ostrzeżenia.
    // Limit deficytu opisuje `target.limited` — bez dublowania.
    ...check.issues.filter((i) => i.code !== "DIRECTION_MISMATCH" && i.code !== "DEFICIT_CAPPED"),
    ...weightChangeWarnings({ trendKgPerWeek: picture.tdee.trendKgPerWeek, weightKg: currentKg, direction: goal.direction }),
  ];
  return {
    ...picture,
    check,
    target,
    realistic,
    forecast,
    progress: weightProgress({ direction: goal.direction, startKg: goal.startKg, targetKg: goal.targetKg, currentKg }),
    warnings,
  };
}

/**
 * Zmiana energii na dzień (kcal), którą cel wagowy przekazuje do celu dnia w żywieniu: ujemna = deficyt,
 * dodatnia = nadwyżka (najwyżej `maxDailySurplus`), 0 = utrzymanie.
 * - null — plan bez danych (brak profilu albo pomiaru wagi): żywienie zostaje przy ręcznym ustawieniu;
 * - 0 — cel „utrzymać” albo cel zablokowany przez walidację (osiągnięty, zbyt niskie BMI, < 18 lat):
 *   bezpieczniej jeść do zapotrzebowania niż dalej ciąć.
 * Dolne progi (TDEE − 600, BMR) i dni bez deficytu (akcent, długi bieg, start) nakłada `dayTarget`.
 */
export function goalKcalChangeForNutrition(plan: Pick<WeightGoalPlan, "check">): number | null {
  if (!plan.check) return null;
  if (!plan.check.ok) return 0;
  const change = plan.check.dailyKcalChange;
  if (!Number.isFinite(change)) return 0;
  return change > 0 ? Math.min(change, GOAL_LIMITS.maxDailySurplus) : change;
}
