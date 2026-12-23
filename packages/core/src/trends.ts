// Trendy „jednego ekranu życia”: serie dzienne (waga i średnia 7-dniowa, kcal, kroki, sen, RHR, HRV, nastrój,
// energia), podsumowania zakresu i proste zależności z Twoich danych (np. „po śnie < 6,5 h RHR następnego dnia
// +X”). To obserwacje, nie diagnoza: liczymy tylko przy co najmniej 5 dniach w każdej grupie.

import { addDays } from "./calendar";
import { type AdaptiveTdee, type EnergyDay, adaptiveTdee } from "./adaptive-tdee";
import { withoutOpenDay } from "./local-day";
import { mean } from "./stats";

export interface TrendDay {
  day: string;
  weightKg?: number | null;
  intakeKcal?: number | null;
  steps?: number | null;
  sleepHours?: number | null;
  rhr?: number | null;
  hrv?: number | null;
  /** nastrój 1–5 */
  mood?: number | null;
  /** energia 1–5 */
  energy?: number | null;
}

export type TrendMetric = "weightKg" | "intakeKcal" | "steps" | "sleepHours" | "rhr" | "hrv" | "mood" | "energy";
export const TREND_METRICS: readonly TrendMetric[] = ["weightKg", "intakeKcal", "steps", "sleepHours", "rhr", "hrv", "mood", "energy"];

/** Zakresy ekranu „Trendy” w tygodniach. */
export const TREND_RANGES = [4, 12, 26] as const;
export type TrendRange = (typeof TREND_RANGES)[number];

const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits;
const pl = (v: number, digits = 1) => String(round(v, digits)).replace(".", ",");

/**
 * Średnia krocząca z ostatnich `window` dni (włącznie z bieżącym), liczona z dni z pomiarem.
 * Null, gdy w oknie jest mniej niż `minCount` pomiarów.
 */
export function rollingMean(values: (number | null | undefined)[], window = 7, minCount = 3): (number | null)[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1).filter(has);
    return slice.length >= minCount ? mean(slice) : null;
  });
}

/** Średnie kolejnych tygodni (po 7 wartości od początku); null = tydzień bez pomiaru. */
export function weeklyMeans(values: (number | null | undefined)[]): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i < values.length; i += 7) {
    const week = values.slice(i, i + 7).filter(has);
    out.push(week.length > 0 ? mean(week) : null);
  }
  return out;
}

/**
 * Text alternative for a weekly-means bar chart: "<title>, <weeks>" with one entry per week
 * (oldest first); weeks without a measurement use `noData`. All wording is injected by the caller.
 */
export function weeklyBarsLabel(
  weekly: (number | null)[],
  text: { format: (v: number) => string; noData: string; item: (n: number, value: string) => string; whole: (weeks: string) => string },
): string {
  const items = weekly.map((v, i) => text.item(i + 1, v === null ? text.noData : text.format(v)));
  return text.whole(items.join("; "));
}

export interface WeeklyBarsView {
  /** bar heights 0..1 (min → max), null = week without a measurement; all 0.5 when the series is flat */
  fractions: (number | null)[];
  /** range under `FLAT_RANGE_SHARE` of the mean: draw flat bars instead of exaggerating noise */
  flat: boolean;
  first: number | null;
  last: number | null;
  /** last − first known weekly mean; null with fewer than two known weeks */
  change: number | null;
}

/** A weekly series whose max − min is below this share of its mean is drawn flat. */
export const FLAT_RANGE_SHARE = 0.03;

/** Layout numbers for the weekly bar chart; the UI only draws them and prints first → last (change). */
export function weeklyBarsView(weekly: (number | null)[]): WeeklyBarsView {
  const known = weekly.filter((v): v is number => v !== null);
  if (known.length === 0) return { fractions: weekly.map(() => null), flat: true, first: null, last: null, change: null };
  const min = Math.min(...known);
  const max = Math.max(...known);
  const avg = mean(known);
  const flat = max === min || (avg !== 0 && (max - min) / Math.abs(avg) < FLAT_RANGE_SHARE);
  return {
    fractions: weekly.map((v) => (v === null ? null : flat ? 0.5 : (v - min) / (max - min))),
    flat,
    first: known[0]!,
    last: known[known.length - 1]!,
    change: known.length >= 2 ? known[known.length - 1]! - known[0]! : null,
  };
}

export interface SeriesSummary {
  count: number;
  average: number | null;
  min: number | null;
  max: number | null;
  first: number | null;
  last: number | null;
}

export function summarize(values: (number | null | undefined)[]): SeriesSummary {
  const v = values.filter(has);
  if (v.length === 0) return { count: 0, average: null, min: null, max: null, first: null, last: null };
  return { count: v.length, average: mean(v), min: Math.min(...v), max: Math.max(...v), first: v[0]!, last: v[v.length - 1]! };
}

export interface TrendSeries {
  /** dni zakresu od najstarszego */
  days: string[];
  values: Record<TrendMetric, (number | null)[]>;
  /** waga — średnia z 7 dni (liczona także z dni sprzed zakresu) */
  weightAvg7: (number | null)[];
  /** zmiana średniej 7-dniowej od pierwszej do ostatniej wartości w zakresie (kg) */
  weightAvgChangeKg: number | null;
  /** adaptacyjne TDEE na koniec każdego tygodnia zakresu (null = za mało danych i brak wzoru) */
  tdeeWeekly: { day: string; tdee: number | null; source: AdaptiveTdee["source"] }[];
  summary: Record<TrendMetric, SeriesSummary>;
}

/**
 * Serie zakresu `weeks` tygodni kończącego się na `end`. `days` może zawierać też dni sprzed zakresu
 * (średnia 7-dniowa wagi i TDEE potrzebują historii). Z `today` kalorie i kroki dzisiejszego, niezamkniętego dnia
 * nie wchodzą do serii ani średnich.
 */
export function buildTrendSeries(allDays: TrendDay[], options: { end: string; weeks: number; formulaTdee?: number | null; today?: string }): TrendSeries {
  const days = withoutOpenDay(allDays, options.today);
  const count = options.weeks * 7;
  const start = addDays(options.end, -(count - 1));
  const byDay = new Map(days.map((d) => [d.day, d]));
  const range = Array.from({ length: count }, (_, i) => addDays(start, i));
  const pick = (d: TrendDay | undefined, m: TrendMetric) => {
    const v = d?.[m];
    return has(v) ? v : null;
  };
  const values = Object.fromEntries(TREND_METRICS.map((m) => [m, range.map((day) => pick(byDay.get(day), m))])) as Record<
    TrendMetric,
    (number | null)[]
  >;
  // Średnia 7 dni z 6 dniami poprzedzającymi zakres.
  const lead = Array.from({ length: 6 }, (_, i) => addDays(start, i - 6));
  const weightWithLead = [...lead, ...range].map((day) => pick(byDay.get(day), "weightKg"));
  const weightAvg7 = rollingMean(weightWithLead, 7, 3).slice(6);

  const energy: EnergyDay[] = days.map((d) => ({ day: d.day, weightKg: d.weightKg ?? null, intakeKcal: d.intakeKcal ?? null }));
  const tdeeWeekly = Array.from({ length: options.weeks }, (_, w) => {
    const day = addDays(start, w * 7 + 6);
    const result = adaptiveTdee(energy, { end: day, formulaTdee: options.formulaTdee ?? null });
    return { day, tdee: result.tdee, source: result.source };
  });
  const summary = Object.fromEntries(TREND_METRICS.map((m) => [m, summarize(values[m])])) as Record<TrendMetric, SeriesSummary>;
  const avg = summarize(weightAvg7);
  const weightAvgChangeKg = avg.count >= 2 ? avg.last! - avg.first! : null;
  return { days: range, values, weightAvg7, weightAvgChangeKg, tdeeWeekly, summary };
}

export interface PeriodComparison {
  /** średnia z bieżącego zakresu */
  current: number;
  /** średnia z poprzedniego zakresu o tej samej długości */
  previous: number;
  /** current − previous */
  delta: number;
}

/** Minimum pomiarów w każdym z dwóch okresów, żeby porównanie coś mówiło. */
export const COMPARISON_MIN_COUNT = 3;

/**
 * Porównanie średniej z ostatnich `weeks` tygodni (do `end`) ze średnią z `weeks` tygodni wcześniej.
 * Zwraca null, gdy w którymkolwiek okresie jest mniej niż `COMPARISON_MIN_COUNT` pomiarów. `today` jak w `buildTrendSeries`.
 */
export function comparePeriods(days: TrendDay[], metric: TrendMetric, options: { end: string; weeks: number; today?: string }): PeriodComparison | null {
  const count = Math.round(options.weeks) * 7;
  if (!(count > 0)) return null;
  const currentStart = addDays(options.end, -(count - 1));
  const previousStart = addDays(currentStart, -count);
  const cur: number[] = [];
  const prev: number[] = [];
  for (const d of withoutOpenDay(days, options.today)) {
    const v = d[metric];
    if (!has(v)) continue;
    if (d.day >= currentStart && d.day <= options.end) cur.push(v);
    else if (d.day >= previousStart && d.day < currentStart) prev.push(v);
  }
  if (cur.length < COMPARISON_MIN_COUNT || prev.length < COMPARISON_MIN_COUNT) return null;
  const current = mean(cur);
  const previous = mean(prev);
  return { current, previous, delta: current - previous };
}

export type PeriodComparisonView = { kind: "same" } | { kind: "delta"; delta: number };

/**
 * Widok porównania okresów do wyświetlenia: null = ukryj (za mało pomiarów), "same" = zaokrąglona różnica 0,
 * inaczej zaokrąglona różnica ze znakiem (delta). Wspólne dla web i telefonu.
 */
export function periodComparisonView(c: PeriodComparison | null, digits: number): PeriodComparisonView | null {
  if (!c) return null;
  const rounded = Number(c.delta.toFixed(digits));
  return rounded === 0 ? { kind: "same" } : { kind: "delta", delta: rounded };
}

// --- zależności ------------------------------------------------------------------

export const INSIGHT = {
  /** minimum dni w każdej z dwóch grup */
  minSamples: 5,
  shortSleepHours: 6.5,
  activeSteps: 8000,
} as const;

export interface GroupComparison {
  /** średnia, gdy warunek spełniony */
  meanYes: number;
  /** średnia, gdy warunek niespełniony */
  meanNo: number;
  /** meanYes − meanNo */
  diff: number;
  nYes: number;
  nNo: number;
}

/**
 * Porównanie średniej wskaźnika w dniach z warunkiem i bez, w obrębie tego samego dnia. Sen należy do dnia przebudzenia
 * (`sleepDay` w health-import.ts), więc poranne tętno i HRV po nocy z wpisu dnia D są też we wpisie dnia D (#2161).
 * Null, gdy którakolwiek grupa ma mniej niż `minSamples` dni.
 */
export function compareGroups(
  days: TrendDay[],
  options: { condition: (d: TrendDay) => boolean | null; metric: TrendMetric; minSamples?: number },
): GroupComparison | null {
  const minSamples = options.minSamples ?? INSIGHT.minSamples;
  const yes: number[] = [];
  const no: number[] = [];
  for (const d of days) {
    const cond = options.condition(d);
    if (cond === null) continue;
    const v = d[options.metric];
    if (!has(v)) continue;
    (cond ? yes : no).push(v);
  }
  if (yes.length < minSamples || no.length < minSamples) return null;
  const meanYes = mean(yes);
  const meanNo = mean(no);
  return { meanYes, meanNo, diff: meanYes - meanNo, nYes: yes.length, nNo: no.length };
}

export type InsightCode = "SLEEP_SHORT_RHR" | "SLEEP_SHORT_HRV" | "SLEEP_SHORT_MOOD" | "STEPS_ENERGY";

export interface Insight {
  code: InsightCode;
  message: string;
  comparison: GroupComparison;
}

const sleepShort = (d: TrendDay) => (has(d.sleepHours) ? d.sleepHours < INSIGHT.shortSleepHours : null);

/** Najważniejsze zależności z danych (tylko wyraźne różnice; kolejność stała). */
export function trendInsights(days: TrendDay[]): Insight[] {
  const out: Insight[] = [];
  const sleep = pl(INSIGHT.shortSleepHours);

  const rhr = compareGroups(days, { condition: sleepShort, metric: "rhr" });
  if (rhr && Math.abs(rhr.diff) >= 1) {
    out.push({
      code: "SLEEP_SHORT_RHR",
      comparison: rhr,
      message:
        rhr.diff > 0
          ? `Po nocach krótszych niż ${sleep} h tętno spoczynkowe następnego dnia jest średnio o ${pl(rhr.diff)} ud./min wyższe (${rhr.nYes} takich nocy).`
          : `Po nocach krótszych niż ${sleep} h tętno spoczynkowe następnego dnia jest średnio o ${pl(-rhr.diff)} ud./min niższe (${rhr.nYes} takich nocy).`,
    });
  }

  const hrv = compareGroups(days, { condition: sleepShort, metric: "hrv" });
  if (hrv && Math.abs(hrv.diff) >= 2) {
    out.push({
      code: "SLEEP_SHORT_HRV",
      comparison: hrv,
      message: `Po nocach krótszych niż ${sleep} h HRV następnego dnia jest średnio o ${pl(Math.abs(hrv.diff), 0)} ms ${hrv.diff < 0 ? "niższe" : "wyższe"}.`,
    });
  }

  const mood = compareGroups(days, { condition: sleepShort, metric: "mood" });
  if (mood && Math.abs(mood.diff) >= 0.3) {
    out.push({
      code: "SLEEP_SHORT_MOOD",
      comparison: mood,
      message: `W dni po krótszym śnie oceniasz nastrój średnio o ${pl(Math.abs(mood.diff))} pkt ${mood.diff < 0 ? "niżej" : "wyżej"} (skala 1–5).`,
    });
  }

  const energy = compareGroups(days, {
    condition: (d) => (has(d.steps) ? d.steps >= INSIGHT.activeSteps : null),
    metric: "energy",
  });
  if (energy && Math.abs(energy.diff) >= 0.3) {
    out.push({
      code: "STEPS_ENERGY",
      comparison: energy,
      message: `W dni z co najmniej ${INSIGHT.activeSteps} krokami oceniasz energię średnio o ${pl(Math.abs(energy.diff))} pkt ${energy.diff > 0 ? "wyżej" : "niżej"}.`,
    });
  }
  return out;
}

export interface TdeeEstimateView {
  /** "estimate": show value + source; "not-enough-data": show no number */
  state: "estimate" | "not-enough-data";
  value: number | null;
  low: number | null;
  high: number | null;
  source: AdaptiveTdee["source"];
  /** still missing for an own-data estimate (all zero when the estimate rests on the user's data) */
  missing: AdaptiveTdee["missing"];
}

/**
 * What the trends screen shows for "estimated daily energy use": the own-data / blended value with its range,
 * the formula value as an explicitly labelled fallback, and no number at all when neither exists.
 */
export function tdeeEstimateView(tdee: AdaptiveTdee): TdeeEstimateView {
  const shown = tdee.source !== "none" && tdee.tdee !== null && Number.isFinite(tdee.tdee);
  const ownData = tdee.source === "adaptive" || tdee.source === "blended";
  return {
    state: shown ? "estimate" : "not-enough-data",
    value: shown ? Math.round(tdee.tdee as number) : null,
    low: shown && ownData && tdee.low !== null ? Math.round(tdee.low) : null,
    high: shown && ownData && tdee.high !== null ? Math.round(tdee.high) : null,
    source: tdee.source,
    missing: tdee.missing,
  };
}
