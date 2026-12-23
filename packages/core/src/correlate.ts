// Ostrożne korelacje: współczynnik rangowy Spearmana z minimalną liczbą par i etykietą siły.
// Wynik opisuje współwystępowanie, nigdy przyczynę — typ nie ma pola o przyczynowości. Treść pisze interfejs.
// Pary: sen → tempo następnego dnia oraz średnie kcal (7 dni) → zmiana wagi w kolejnych 14 dniach.

import { addDays, daysBetween } from "./local-day";
import { weightTrend, type WellnessRow } from "./wellness";
import { round1 } from "./round";

export const CORRELATION_MIN_PAIRS = 21;
/** Poniżej tylu dni rozpiętości pary dodajemy `shortSpan` (za krótko, by wykluczyć przypadek lub jeden tydzień). */
export const CORRELATION_MIN_SPAN_DAYS = 42;
/** |r| poniżej `weak` = słaba, poniżej `moderate` = umiarkowana, od `moderate` = silna. */
export const CORRELATION_STRENGTH = { weak: 0.3, moderate: 0.6 } as const;

export interface CorrelationPair {
  /** dzień pary `YYYY-MM-DD` (do oceny rozpiętości) */
  day: string;
  x: number;
  y: number;
}

export type CorrelationStatus = "insufficient" | "weak" | "moderate" | "strong";

export interface CorrelationResult {
  status: CorrelationStatus;
  /** Spearman r (−1…1), zaokrąglone do 0,01; null gdy za mało par albo seria stała */
  r: number | null;
  n: number;
  direction: "positive" | "negative" | "none";
  /** rozpiętość par w dniach (0 przy < 2 parach) */
  spanDays: number;
  /** true, gdy pary obejmują mniej niż `CORRELATION_MIN_SPAN_DAYS` dni */
  shortSpan: boolean;
  /** powód braku wyniku: `too-few-pairs` albo `constant-series` */
  reason: "too-few-pairs" | "constant-series" | null;
}

function ranks(values: readonly number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const out = new Array<number>(values.length);
  for (let a = 0; a < order.length; ) {
    let b = a;
    while (b + 1 < order.length && order[b + 1]!.v === order[a]!.v) b++;
    const rank = (a + b) / 2 + 1;
    for (let k = a; k <= b; k++) out[order[k]!.i] = rank;
    a = b + 1;
  }
  return out;
}

function pearson(a: readonly number[], b: readonly number[]): number | null {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let cov = 0;
  let va = 0;
  let vb = 0;
  for (let i = 0; i < n; i++) {
    cov += (a[i]! - ma) * (b[i]! - mb);
    va += (a[i]! - ma) ** 2;
    vb += (b[i]! - mb) ** 2;
  }
  if (va === 0 || vb === 0) return null;
  return cov / Math.sqrt(va * vb);
}

export function correlate(pairs: readonly CorrelationPair[], options: { minPairs?: number } = {}): CorrelationResult {
  const minPairs = Math.max(3, options.minPairs ?? CORRELATION_MIN_PAIRS);
  const valid = pairs.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const days = valid.map((p) => p.day).sort();
  const spanDays = days.length >= 2 ? daysBetween(days[0]!, days[days.length - 1]!) : 0;
  const base = { n: valid.length, spanDays, shortSpan: spanDays < CORRELATION_MIN_SPAN_DAYS };
  if (valid.length < minPairs) return { ...base, status: "insufficient", r: null, direction: "none", reason: "too-few-pairs" };
  const rho = pearson(ranks(valid.map((p) => p.x)), ranks(valid.map((p) => p.y)));
  if (rho === null) return { ...base, status: "insufficient", r: null, direction: "none", reason: "constant-series" };
  const r = Math.round(rho * 100) / 100;
  const abs = Math.abs(r);
  const status: CorrelationStatus = abs < CORRELATION_STRENGTH.weak ? "weak" : abs < CORRELATION_STRENGTH.moderate ? "moderate" : "strong";
  return { ...base, status, r, direction: r > 0 ? "positive" : r < 0 ? "negative" : "none", reason: null };
}

/**
 * Sen nocy → tempo (s/km) biegu po tej nocy. Wpis snu należy do dnia przebudzenia (`sleepDay` w health-import.ts;
 * ręczny wpis i karta gotowości tak samo), więc noc z wpisu dnia D poprzedza biegi dnia D — to ten sam dzień (#2161).
 * Biegi powinny być przefiltrowane do porównywalnego wysiłku (np. tylko spokojne) — to zadanie wywołującego.
 * Kilka biegów jednego dnia → średnia tempa.
 */
export function sleepVsNextDayPace(wellness: readonly WellnessRow[], runs: readonly { day: string; paceSecPerKm: number }[]): CorrelationPair[] {
  const pace = new Map<string, number[]>();
  for (const r of runs) {
    if (!Number.isFinite(r.paceSecPerKm) || r.paceSecPerKm <= 0) continue;
    pace.set(r.day, [...(pace.get(r.day) ?? []), r.paceSecPerKm]);
  }
  const out: CorrelationPair[] = [];
  for (const w of wellness) {
    const minutes = w.sleep_minutes;
    if (minutes === null || minutes === undefined || !Number.isFinite(minutes) || minutes <= 0) continue;
    const paces = pace.get(w.day);
    if (!paces) continue;
    out.push({ day: w.day, x: round1(minutes / 60), y: paces.reduce((s, v) => s + v, 0) / paces.length });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Sen (godziny) → energia (1–5) z tego samego wpisu dnia D: sen dnia D to noc przed D (jak w gotowości), a energia
 * opisuje dzień, który po niej nastąpił. Dni bez snu albo bez energii nie tworzą pary (brak wpisu nie jest zerem).
 */
export function sleepVsEnergy(days: readonly { day: string; sleepHours?: number | null; energy?: number | null }[]): CorrelationPair[] {
  const out: CorrelationPair[] = [];
  for (const d of days) {
    const { sleepHours: h, energy: e } = d;
    if (h === null || h === undefined || !Number.isFinite(h) || h <= 0) continue;
    if (e === null || e === undefined || !Number.isFinite(e) || e < 1 || e > 5) continue;
    out.push({ day: d.day, x: round1(h), y: e });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Średnie dzienne kcal z 7 dni kończących się dniem D (wymaga ≥ 5 dni z zapisem) → zmiana wagi w 14 dniach
 * po D (`weightTrend`, wymaga ≥ 2 pomiarów). Dni bez zapisu kcal nie liczą się jako 0.
 */
export function intakeVsWeightChange(kcalByDay: ReadonlyMap<string, number>, wellness: readonly WellnessRow[]): CorrelationPair[] {
  const out: CorrelationPair[] = [];
  const rows = [...wellness];
  for (const day of [...kcalByDay.keys()].sort()) {
    const window: number[] = [];
    for (let i = 0; i < 7; i++) {
      const v = kcalByDay.get(addDays(day, -i));
      if (v !== undefined && Number.isFinite(v) && v > 0) window.push(v);
    }
    if (window.length < 5) continue;
    // okno wagi zaczyna się po D, więc pomiary sprzed D nie wchodzą do pary
    const after = weightTrend(rows.filter((r) => r.day > day), addDays(day, 14), 14);
    if (after.changeKg === null) continue;
    out.push({ day, x: Math.round(window.reduce((s, v) => s + v, 0) / window.length), y: after.changeKg });
  }
  return out;
}
