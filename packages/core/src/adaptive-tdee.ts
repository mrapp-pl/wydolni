// Adaptacyjne zapotrzebowanie (jak w MacroFactor): TDEE liczone z faktycznego trendu wagi i średniego spożycia,
// TDEE ≈ spożycie − (Δmasy × 7700 kcal/kg) / dni. Nachylenie trendu z regresji liniowej pomiarów z 28 dni
// (odporna na pojedyncze „wodne” skoki), przedział ufności z błędu nachylenia i rozrzutu spożycia.
// Przy małej liczbie danych wynik łączymy z szacunkiem ze wzoru (ważenie odwrotnością wariancji) —
// im więcej dni, tym bardziej liczą się Twoje dane. Prognoza daty celu z planowanego tempa i z trendu.

import { addDays, daysBetween } from "./calendar";
import { KCAL_PER_KG, type WeightDirection } from "./goals";

export interface EnergyDay {
  day: string;
  weightKg?: number | null;
  /** suma kcal z dziennika żywienia; null = dzień niezapisany (nie 0) */
  intakeKcal?: number | null;
}

export const ADAPTIVE = {
  /** okno analizy (dni) */
  windowDays: 28,
  /** minimum: tyle dni między pierwszym a ostatnim pomiarem wagi w oknie */
  minSpanDays: 13,
  minWeighIns: 8,
  minIntakeDays: 10,
  /** wygładzanie trendu wagi do wykresu (10% nowego pomiaru) */
  emaAlpha: 0.1,
  /** niepewność szacunku ze wzoru: 10% wartości (1 odchylenie) */
  formulaRelSd: 0.1,
  /** wynik spoza tego zakresu traktujemy jako niewiarygodny (np. zmiana nawodnienia, niepełny dziennik) */
  plausible: { min: 1000, max: 6000 },
  /** z = 1,96 → przedział 95% */
  z: 1.96,
} as const;

const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Dzień po dniu od `from` do `to` (włącznie). */
function eachDay(from: string, to: string): string[] {
  const n = daysBetween(from, to);
  return Array.from({ length: Math.max(0, n + 1) }, (_, i) => addDays(from, i));
}

export interface TrendPoint {
  day: string;
  /** pomiar z tego dnia (null = brak) */
  weightKg: number | null;
  /** waga wygładzona (EMA); null przed pierwszym pomiarem */
  trendKg: number | null;
}

/**
 * Waga wygładzona średnią wykładniczą (10% nowego pomiaru), dzień po dniu. Dni bez pomiaru zachowują trend.
 * Wejście w dowolnej kolejności; kilka pomiarów jednego dnia → średnia.
 */
export function weightTrendSeries(days: EnergyDay[], alpha: number = ADAPTIVE.emaAlpha): TrendPoint[] {
  const byDay = new Map<string, number[]>();
  for (const d of days) if (has(d.weightKg)) byDay.set(d.day, [...(byDay.get(d.day) ?? []), d.weightKg]);
  const sorted = [...days].map((d) => d.day).sort();
  if (sorted.length === 0) return [];
  let trend: number | null = null;
  return eachDay(sorted[0]!, sorted[sorted.length - 1]!).map((day) => {
    const values = byDay.get(day);
    const weightKg = values ? values.reduce((a, b) => a + b, 0) / values.length : null;
    if (weightKg !== null) trend = trend === null ? weightKg : trend + alpha * (weightKg - trend);
    return { day, weightKg, trendKg: trend };
  });
}

export interface SlopeFit {
  /** kg na dzień */
  slope: number;
  /** błąd standardowy nachylenia (kg/dzień) */
  slopeSe: number;
  /** wartość linii na ostatni dzień okna */
  endValue: number;
  n: number;
}

/** Regresja liniowa y(x) metodą najmniejszych kwadratów; null przy < 3 punktach albo jednym dniu. */
export function linearFit(points: { x: number; y: number }[]): SlopeFit | null {
  const n = points.length;
  if (n < 3) return null;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (sxx === 0) return null;
  const slope = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  const intercept = my - slope * mx;
  const rss = points.reduce((s, p) => s + (p.y - (intercept + slope * p.x)) ** 2, 0);
  const slopeSe = Math.sqrt(rss / (n - 2) / sxx);
  const maxX = Math.max(...points.map((p) => p.x));
  return { slope, slopeSe, endValue: intercept + slope * maxX, n };
}

export type TdeeSource = "adaptive" | "blended" | "formula" | "none";

export interface AdaptiveTdee {
  /** wynik do użycia (po połączeniu ze wzorem); null = brak danych i brak wzoru */
  tdee: number | null;
  /** przedział 95% wyniku */
  low: number | null;
  high: number | null;
  source: TdeeSource;
  /** sam wynik z danych (bez wzoru) */
  adaptive: number | null;
  adaptiveSe: number | null;
  formula: number | null;
  /** udział danych w wyniku (0–1) */
  dataWeight: number;
  /** nachylenie trendu wagi (kg/tydz.) z regresji */
  trendKgPerWeek: number | null;
  /** waga z linii trendu na koniec okna */
  trendKg: number | null;
  avgIntakeKcal: number | null;
  weighIns: number;
  intakeDays: number;
  windowDays: number;
  /** ile jeszcze dni z wagą i z dziennikiem, żeby liczyć z Twoich danych (0 = wystarczy) */
  missing: { weighIns: number; intakeDays: number; spanDays: number };
}

export interface AdaptiveTdeeOptions {
  /** koniec okna (włącznie) */
  end: string;
  /** szacunek ze wzoru (np. dailyEnergy().tdee) — punkt startowy i wsparcie przy małej liczbie danych */
  formulaTdee?: number | null;
  windowDays?: number;
}

/**
 * Adaptacyjne TDEE z ostatnich `windowDays` dni do `end`. Bez wystarczających danych → szacunek ze wzoru.
 * Dni bez wpisu w dzienniku żywienia nie liczą się jako 0 kcal (pomijane w średniej).
 */
export function adaptiveTdee(days: EnergyDay[], options: AdaptiveTdeeOptions): AdaptiveTdee {
  const windowDays = options.windowDays ?? ADAPTIVE.windowDays;
  const from = addDays(options.end, -(windowDays - 1));
  const inWindow = days.filter((d) => d.day >= from && d.day <= options.end);
  // Kilka pomiarów jednego dnia = jeden punkt (średnia); kolejność wejścia nie wpływa na wynik.
  const weightsByDay = new Map<string, number[]>();
  for (const d of inWindow) if (has(d.weightKg)) weightsByDay.set(d.day, [...(weightsByDay.get(d.day) ?? []), d.weightKg]);
  const weights = [...weightsByDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([day, values]) => ({ x: daysBetween(from, day), y: values.reduce((a, b) => a + b, 0) / values.length }));
  const intakes = [...inWindow].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).map((d) => d.intakeKcal).filter((v): v is number => has(v) && v > 0);
  const span = weights.length > 0 ? Math.max(...weights.map((w) => w.x)) - Math.min(...weights.map((w) => w.x)) : 0;
  const formula = has(options.formulaTdee) && options.formulaTdee > 0 ? options.formulaTdee : null;

  const missing = {
    weighIns: Math.max(0, ADAPTIVE.minWeighIns - weights.length),
    intakeDays: Math.max(0, ADAPTIVE.minIntakeDays - intakes.length),
    spanDays: Math.max(0, ADAPTIVE.minSpanDays - span),
  };
  const fit = linearFit(weights);
  const avgIntake = intakes.length > 0 ? intakes.reduce((a, b) => a + b, 0) / intakes.length : null;
  const base = {
    formula,
    trendKgPerWeek: fit ? fit.slope * 7 : null,
    trendKg: fit ? fit.endValue : null,
    avgIntakeKcal: avgIntake,
    weighIns: weights.length,
    intakeDays: intakes.length,
    windowDays,
    missing,
  };
  const formulaOnly = (): AdaptiveTdee => {
    const sd = formula !== null ? formula * ADAPTIVE.formulaRelSd : null;
    return {
      ...base,
      tdee: formula,
      low: formula !== null && sd !== null ? formula - ADAPTIVE.z * sd : null,
      high: formula !== null && sd !== null ? formula + ADAPTIVE.z * sd : null,
      source: formula !== null ? "formula" : "none",
      adaptive: null,
      adaptiveSe: null,
      dataWeight: 0,
    };
  };

  const enough = missing.weighIns === 0 && missing.intakeDays === 0 && missing.spanDays === 0;
  if (!enough || !fit || avgIntake === null) return formulaOnly();

  const adaptive = avgIntake - fit.slope * KCAL_PER_KG;
  if (adaptive < ADAPTIVE.plausible.min || adaptive > ADAPTIVE.plausible.max) return formulaOnly();

  const intakeSd =
    intakes.length > 1 ? Math.sqrt(intakes.reduce((s, v) => s + (v - avgIntake) ** 2, 0) / (intakes.length - 1)) : 0;
  const adaptiveSe = Math.sqrt((fit.slopeSe * KCAL_PER_KG) ** 2 + intakeSd ** 2 / intakes.length);

  let tdee = adaptive;
  let se = adaptiveSe;
  let dataWeight = 1;
  if (formula !== null) {
    const fSd = formula * ADAPTIVE.formulaRelSd;
    const wA = 1 / Math.max(adaptiveSe, 1) ** 2;
    const wF = 1 / fSd ** 2;
    dataWeight = wA / (wA + wF);
    tdee = dataWeight * adaptive + (1 - dataWeight) * formula;
    se = Math.sqrt(1 / (wA + wF));
  }
  return {
    ...base,
    tdee,
    low: tdee - ADAPTIVE.z * se,
    high: tdee + ADAPTIVE.z * se,
    source: dataWeight >= 0.9 ? "adaptive" : "blended",
    adaptive,
    adaptiveSe,
    dataWeight,
  };
}

export type TdeeConfidenceLevel = "low" | "medium" | "high";

export interface TdeeConfidence {
  level: TdeeConfidenceLevel;
  /** około tylu dni z wagą i dziennikiem brakuje do liczenia z Twoich danych (0 = wystarczy) */
  moreDays: number;
}

/** Szeroki przedział (połowa > 15% wyniku) obniża „wysoką” pewność do „średniej” (np. mocno skaczące wagi). */
const NOISY_HALF_WIDTH = 0.15;

/**
 * Jak bardzo ufać szacunkowi zapotrzebowania. low = tylko wzór (za mało danych), medium = dane z domieszką wzoru
 * albo rozrzucone, high = praktycznie same dane. `moreDays` to dolna granica: ważenie i dziennik dopisują się
 * najwyżej raz dziennie, więc brakuje co najmniej tylu dni, ile wynosi największy z braków.
 */
export function tdeeConfidence(tdee: AdaptiveTdee): TdeeConfidence {
  const { weighIns, intakeDays, spanDays } = tdee.missing;
  const moreDays = Math.ceil(Math.max(weighIns, intakeDays, spanDays));
  if (tdee.source === "formula" || tdee.source === "none") return { level: "low", moreDays };
  const halfWidth = tdee.tdee !== null && tdee.low !== null && tdee.high !== null && tdee.tdee > 0 ? (tdee.high - tdee.low) / 2 / tdee.tdee : 0;
  const level = tdee.source === "adaptive" && halfWidth <= NOISY_HALF_WIDTH ? "high" : "medium";
  return { level, moreDays: 0 };
}

// --- prognoza celu ----------------------------------------------------------------

/** Prognozy dalsze niż 3 lata nie mają sensu (pokazujemy „brak prognozy”). */
export const MAX_FORECAST_DAYS = 3 * 365;

export interface GoalForecast {
  /** dni do celu; null = tempo zerowe albo w złą stronę */
  days: number | null;
  date: string | null;
}

/** Data osiągnięcia wagi docelowej przy zmianie `weeklyChangeKg` (ujemna = spadek). */
export function forecastDate(input: { currentKg: number; targetKg: number; weeklyChangeKg: number; today: string }): GoalForecast {
  const remaining = input.targetKg - input.currentKg;
  if (Math.abs(remaining) < 0.05) return { days: 0, date: input.today };
  const perDay = input.weeklyChangeKg / 7;
  if (!Number.isFinite(perDay) || perDay === 0 || Math.sign(perDay) !== Math.sign(remaining)) return { days: null, date: null };
  const days = Math.ceil(remaining / perDay - 1e-9);
  if (days > MAX_FORECAST_DAYS) return { days: null, date: null };
  return { days, date: addDays(input.today, days) };
}

export interface GoalEnergyInput {
  direction: WeightDirection;
  currentKg: number;
  targetKg: number;
  /** zmiana tygodniowa po limitach (dailyGoalTarget().weeklyChangeKg) */
  plannedWeeklyChangeKg: number;
  /** faktyczny trend (adaptiveTdee().trendKgPerWeek) */
  trendKgPerWeek: number | null;
  today: string;
}

export interface GoalEnergyForecast {
  /** przy planowanym tempie (jeśli trzymasz cel kcal) */
  planned: GoalForecast;
  /** przy obecnym trendzie wagi */
  trend: GoalForecast;
  /** trend idzie w stronę celu */
  onTrack: boolean | null;
}

/** Dwie prognozy daty celu: z planu (cel kcal) i z obecnego trendu wagi. */
export function goalForecast(input: GoalEnergyInput): GoalEnergyForecast {
  const planned = forecastDate({ currentKg: input.currentKg, targetKg: input.targetKg, weeklyChangeKg: input.plannedWeeklyChangeKg, today: input.today });
  const trend =
    input.trendKgPerWeek === null
      ? { days: null, date: null }
      : forecastDate({ currentKg: input.currentKg, targetKg: input.targetKg, weeklyChangeKg: input.trendKgPerWeek, today: input.today });
  let onTrack: boolean | null = null;
  if (input.trendKgPerWeek !== null) {
    if (input.direction === "maintain") onTrack = Math.abs(input.trendKgPerWeek) <= 0.2;
    else onTrack = trend.days !== null;
  }
  return { planned, trend, onTrack };
}
