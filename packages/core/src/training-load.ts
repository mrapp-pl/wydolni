// Obciążenie treningowe z oceny wysiłku (sesyjne RPE): obciążenie = minuty × RPE (1–10). Kondycja = średnia
// wykładnicza obciążenia z 42 dni, zmęczenie = z 7 dni, świeżość = kondycja − zmęczenie (model jak w popularnych
// narzędziach treningowych). Trening bez oceny dostaje szacunek z rodzaju jednostki — oznaczony, żeby UI mógł
// poprosić o ocenę. To wskazówka treningowa, nie ocena zdrowia.

import { addDays, daysBetween } from "./calendar";
import { getUnit } from "./catalog";
import { round1, round2 } from "./round";

export const FITNESS_DAYS = 42;
export const FATIGUE_DAYS = 7;
/** Ile dni historii przed pokazanym okresem liczymy, żeby średnie się „rozgrzały”. */
export const WARMUP_DAYS = 84;

export interface LoadActivity {
  date: string;
  durationS: number;
  rpe: number | null;
  sport: string;
  unitCode?: string | null;
  race?: boolean;
  /** RPE estimated by the caller (e.g. a strength-module session from its logged RIR); used when `rpe` is missing. */
  estimatedRpe?: number | null;
}

const validRpe = (rpe: number | null) => rpe !== null && Number.isInteger(rpe) && rpe >= 1 && rpe <= 10;

/** Szacunek RPE bez oceny: szacunek wywołującego (`estimatedRpe`), start 9, akcent 7, długi 5, spokojny 3; inne 4. */
export function estimateRpe(a: Pick<LoadActivity, "unitCode" | "race" | "estimatedRpe">): number {
  if (a.estimatedRpe !== undefined && a.estimatedRpe !== null && validRpe(a.estimatedRpe)) return a.estimatedRpe;
  if (a.race) return 9;
  const unit = a.unitCode ? getUnit(a.unitCode) : undefined;
  if (unit?.quality) return 7;
  if (unit?.long) return 5;
  if (unit?.category === "E") return 3;
  return 4;
}

/** Wartość RPE po dotknięciu `picked`: ponowne dotknięcie zaznaczonej wartości czyści ocenę (null); poza 1–10 bez zmian. */
export function rpeAfterPick(current: number | null, picked: number): number | null {
  if (!validRpe(picked)) return validRpe(current) ? current : null;
  return current === picked ? null : picked;
}

/** Obciążenie jednego treningu (minuty × RPE) i czy RPE było szacowane. */
export function sessionLoad(a: LoadActivity): { load: number; estimated: boolean } {
  const minutes = Number.isFinite(a.durationS) ? Math.max(0, a.durationS) / 60 : 0;
  const estimated = !validRpe(a.rpe);
  return { load: minutes * (estimated ? estimateRpe(a) : (a.rpe as number)), estimated };
}

export interface LoadPoint {
  date: string;
  load: number;
  fitness: number;
  fatigue: number;
  form: number;
}

export interface LoadSeries {
  points: LoadPoint[];
  /** treningi w okresie bez własnej oceny (szacowane) */
  estimated: number;
  /** treningi w okresie */
  sessions: number;
  /** dni od pierwszego treningu w danych (do oceny, czy średnie są już wiarygodne) */
  historyDays: number;
}


/**
 * Seria dzienna od `from` do `to` (włącznie). Średnie liczone od `from − WARMUP_DAYS`, więc podaj aktywności
 * także z tego okresu.
 */
export function loadSeries(activities: readonly LoadActivity[], from: string, to: string): LoadSeries {
  const start = addDays(from, -WARMUP_DAYS);
  const byDay = new Map<string, number>();
  let estimated = 0;
  let sessions = 0;
  let first: string | null = null;
  for (const a of activities) {
    if (a.date < start || a.date > to) continue;
    const s = sessionLoad(a);
    byDay.set(a.date, (byDay.get(a.date) ?? 0) + s.load);
    if (first === null || a.date < first) first = a.date;
    if (a.date >= from) {
      sessions += 1;
      if (s.estimated) estimated += 1;
    }
  }
  const points: LoadPoint[] = [];
  let fitness = 0;
  let fatigue = 0;
  const total = daysBetween(start, to);
  for (let i = 0; i <= total; i++) {
    const date = addDays(start, i);
    const load = byDay.get(date) ?? 0;
    fitness += (load - fitness) / FITNESS_DAYS;
    fatigue += (load - fatigue) / FATIGUE_DAYS;
    if (date >= from) points.push({ date, load: Math.round(load), fitness: round1(fitness), fatigue: round1(fatigue), form: round1(fitness - fatigue) });
  }
  return { points, estimated, sessions, historyDays: first === null ? 0 : daysBetween(first, to) + 1 };
}

export type LoadState = "noData" | "building" | "fresh" | "balanced" | "productive" | "overreaching";

export interface LoadStatus {
  state: LoadState;
  fitness: number;
  fatigue: number;
  form: number;
  /** świeżość względem kondycji (%), np. −20 */
  formPct: number | null;
  /** zmiana kondycji w ostatnich 7 dniach (%) */
  rampPct: number | null;
  /** średnie obciążenie z 7 dni / średnie z 28 dni; > 1,5 = gwałtowny skok */
  acuteChronic: number | null;
  spike: boolean;
}

/** Progi świeżości (% kondycji): powyżej +5 świeżo, −10…+5 równowaga, −30…−10 trening produktywny, niżej przeciążenie. */
export const FORM_BANDS = { fresh: 5, balanced: -10, productive: -30 } as const;
/** Minimalna historia, żeby oceniać formę (dni od pierwszego treningu). */
export const MIN_HISTORY_DAYS = 28;

export function loadStatus(series: LoadSeries): LoadStatus {
  const last = series.points.at(-1);
  if (!last || series.historyDays === 0) {
    return { state: "noData", fitness: 0, fatigue: 0, form: 0, formPct: null, rampPct: null, acuteChronic: null, spike: false };
  }
  const weekAgo = series.points.at(-8);
  const avg = (n: number) => series.points.slice(-n).reduce((s, p) => s + p.load, 0) / n;
  // Acute:chronic needs 28 days of real history: before the first run, days count as 0 and a first week would
  // look like a 4× "spike" (#2209).
  const chronic = series.points.length >= 28 && series.historyDays >= MIN_HISTORY_DAYS ? avg(28) : null;
  const acuteChronic = chronic && chronic > 0 ? round2(avg(7) / chronic) : null;
  const formPct = last.fitness > 0 ? Math.round((last.form / last.fitness) * 100) : null;
  const rampPct = weekAgo && weekAgo.fitness > 0 ? Math.round(((last.fitness - weekAgo.fitness) / weekAgo.fitness) * 100) : null;
  let state: LoadState;
  if (series.historyDays < MIN_HISTORY_DAYS || formPct === null) state = "building";
  else if (formPct > FORM_BANDS.fresh) state = "fresh";
  else if (formPct >= FORM_BANDS.balanced) state = "balanced";
  else if (formPct >= FORM_BANDS.productive) state = "productive";
  else state = "overreaching";
  return {
    state,
    fitness: last.fitness,
    fatigue: last.fatigue,
    form: last.form,
    formPct,
    rampPct,
    acuteChronic,
    spike: acuteChronic !== null && acuteChronic > 1.5,
  };
}

/**
 * Load status for `today` from per-day run totals (date + seconds), e.g. the phone/web `executed` list.
 * RPE is unknown there, so every session load is estimated. `extra` adds other sessions as they are (e.g. strength
 * module sessions from `strengthLoadActivities`). Empty input -> `noData`.
 */
export function runLoadStatus(
  days: readonly { date: string; durationS: number }[],
  today: string,
  extra: readonly LoadActivity[] = [],
): LoadStatus {
  const activities: LoadActivity[] = days.map((d) => ({ date: d.date, durationS: d.durationS, rpe: null, sport: "run" }));
  return loadStatus(loadSeries([...activities, ...extra], addDays(today, -27), today));
}
