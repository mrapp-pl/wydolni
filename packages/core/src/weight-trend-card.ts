// Karta „Trend wagi” (web i mobile pokazują ten sam wynik): wygładzony trend z ostatnich tygodni, zmiana na tydzień,
// jedno zdanie o zapotrzebowaniu z Twoich zapisów (tylko gdy jest policzone z danych) i — przy aktywnym celu wagowym —
// prognoza daty z nachylenia trendu. Bez porad: tylko opis tego, co widać w danych.

import { type EnergyDay, type TrendPoint, adaptiveTdee, forecastDate, weightTrendSeries } from "./adaptive-tdee";
import { addDays } from "./calendar";
import { withoutOpenDay } from "./local-day";

export const WEIGHT_TREND_WEEKS = 8;
/** Poniżej tej zmiany tygodniowej (kg) trend uznajemy za płaski. */
export const FLAT_WEEKLY_KG = 0.05;

export type ForecastState =
  | { kind: "none" }
  | { kind: "reached" }
  | { kind: "flat" }
  | { kind: "away" }
  | { kind: "toofar" }
  | { kind: "date"; date: string; days: number; targetKg: number };

export interface WeightTrendCard {
  /** "ready" = jest trend do pokazania; "thin" = za mało pomiarów */
  status: "ready" | "thin";
  /** ile jeszcze dni z pomiarem wagi i z dziennikiem (do pustego stanu) */
  missing: { weighIns: number; intakeDays: number; spanDays: number };
  /** punkty do wykresu (osiem tygodni do `today`); pomiary i trend wygładzony */
  series: TrendPoint[];
  trendKg: number | null;
  weeklyChangeKg: number | null;
  /** zapotrzebowanie z zapisów — null, gdy wynik pochodzi tylko ze wzoru */
  energy: { kcal: number; low: number; high: number } | null;
  forecast: ForecastState;
}

export interface WeightTrendCardInput {
  days: EnergyDay[];
  today: string;
  formulaTdee?: number | null;
  /** waga docelowa aktywnego celu (kg); brak = bez prognozy */
  targetKg?: number | null;
}

export function weightTrendCard(input: WeightTrendCardInput): WeightTrendCard {
  const { today } = input;
  const from = addDays(today, -(WEIGHT_TREND_WEEKS * 7 - 1));
  const tdee = adaptiveTdee(withoutOpenDay(input.days, today), { end: today, formulaTdee: input.formulaTdee ?? null });
  const series = weightTrendSeries(input.days.filter((d) => d.day <= today)).filter((p) => p.day >= from);
  const weighIns = series.filter((p) => p.weightKg !== null).length;
  const enough = tdee.missing.weighIns === 0 && tdee.missing.spanDays === 0 && tdee.trendKgPerWeek !== null && weighIns > 0;
  const last = [...series].reverse().find((p) => p.trendKg !== null);
  const trendKg = enough && last ? last.trendKg : null;
  const weeklyChangeKg = enough ? tdee.trendKgPerWeek : null;
  const energy =
    enough && (tdee.source === "adaptive" || tdee.source === "blended") && tdee.tdee !== null && tdee.low !== null && tdee.high !== null
      ? { kcal: tdee.tdee, low: tdee.low, high: tdee.high }
      : null;

  let forecast: ForecastState = { kind: "none" };
  const target = input.targetKg;
  if (enough && trendKg !== null && weeklyChangeKg !== null && typeof target === "number" && Number.isFinite(target)) {
    const remaining = target - trendKg;
    if (Math.abs(remaining) < 0.05) forecast = { kind: "reached" };
    else if (Math.abs(weeklyChangeKg) < FLAT_WEEKLY_KG) forecast = { kind: "flat" };
    else if (Math.sign(weeklyChangeKg) !== Math.sign(remaining)) forecast = { kind: "away" };
    else {
      const f = forecastDate({ currentKg: trendKg, targetKg: target, weeklyChangeKg, today });
      forecast = f.date !== null && f.days !== null ? { kind: "date", date: f.date, days: f.days, targetKg: target } : { kind: "toofar" };
    }
  }

  return {
    status: enough ? "ready" : "thin",
    missing: tdee.missing,
    series,
    trendKg,
    weeklyChangeKg,
    energy,
    forecast,
  };
}

