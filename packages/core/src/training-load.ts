// Obciążenie treningowe: obciążenie = minuty × wysiłek (skala RPE 1–10). Wysiłek bierzemy z tętna (`hr-load.ts`, ta sama
// skala), potem z oceny użytkownika (sesyjne RPE), a na końcu z rodzaju jednostki. Kondycja = średnia
// wykładnicza obciążenia z 42 dni, zmęczenie = z 7 dni, świeżość = kondycja − zmęczenie (model jak w popularnych
// narzędziach treningowych). Trening bez oceny dostaje szacunek z rodzaju jednostki — oznaczony, żeby UI mógł
// poprosić o ocenę. To wskazówka treningowa, nie ocena zdrowia.

import { addDays, daysBetween } from "./calendar";
import { getUnit } from "./catalog";
import { hasLoadHr, HR_LOAD_RULES, hrEffort, type HrLoadProfile, HR_LOAD_SPORTS } from "./hr-load";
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
  /** Average heart rate of the activity (bpm); counts only together with the user's `HrLoadProfile`. */
  avgHr?: number | null;
}

/** Where the effort of a session comes from: heart rate, the user's own rating or a guess from the workout type. */
export type LoadSource = "hr" | "rpe" | "guess";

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

/**
 * Load of one session (minutes × effort) with its source: heart rate (runs, walks, rides; needs `hr`), then the user's
 * rating, then the guess. Without `hr` heart rate is never used. `estimated` = the effort is a guess.
 */
export function sessionLoad(a: LoadActivity, hr?: HrLoadProfile | null): { load: number; estimated: boolean; source: LoadSource } {
  const minutes = Number.isFinite(a.durationS) ? Math.max(0, a.durationS) / 60 : 0;
  const fromHr = hr ? hrEffort(a, hr) : null;
  if (fromHr !== null) return { load: minutes * fromHr, estimated: false, source: "hr" };
  if (validRpe(a.rpe)) return { load: minutes * (a.rpe as number), estimated: false, source: "rpe" };
  return { load: minutes * estimateRpe(a), estimated: true, source: "guess" };
}

/** Sessions with both a rating and heart rate needed before ratings are converted, and the limits of the conversion. */
export const RATING_SCALE = { minPairs: 3, min: 0.5, max: 2.5 } as const;

/**
 * How the user's ratings relate to heart rate: load from heart rate / load from ratings over the sessions that have
 * both. People use the 1–10 scale differently (many rate every easy run 2), so without it the same training would
 * look twice as heavy from the day a watch starts recording heart rate. Null = not known (no profile, too few pairs).
 */
export function ratingScale(activities: readonly LoadActivity[], hr?: HrLoadProfile | null): number | null {
  if (!hr) return null;
  let fromHr = 0;
  let fromRating = 0;
  let pairs = 0;
  for (const a of activities) {
    const effort = validRpe(a.rpe) ? hrEffort(a, hr) : null;
    if (effort === null) continue;
    fromHr += a.durationS * effort;
    fromRating += a.durationS * (a.rpe as number);
    pairs += 1;
  }
  if (pairs < RATING_SCALE.minPairs) return null;
  return Math.min(RATING_SCALE.max, Math.max(RATING_SCALE.min, fromHr / fromRating));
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
  /** sessions in the period by the source of their effort (sum = `sessions`) */
  sources: Record<LoadSource, number>;
  /** sessions in the period with a usable heart rate that was not used (no profile, or an implausible average) */
  hrUnused: number;
  /** ratings of runs, walks and rides without heart rate were multiplied by this; null = unchanged (see `ratingScale`) */
  ratingScale: number | null;
  /** dni od pierwszego treningu w danych (do oceny, czy średnie są już wiarygodne) */
  historyDays: number;
}


/**
 * Seria dzienna od `from` do `to` (włącznie). Średnie liczone od `from − WARMUP_DAYS`, więc podaj aktywności
 * także z tego okresu. `hr` = profil tętna użytkownika (jeden, bieżący, dla całej historii — zmiana HRmax nie robi
 * wtedy skoku w środku wykresu); bez niego liczymy z ocen i szacunków.
 */
export function loadSeries(activities: readonly LoadActivity[], from: string, to: string, hr?: HrLoadProfile | null): LoadSeries {
  const start = addDays(from, -WARMUP_DAYS);
  const byDay = new Map<string, number>();
  const sources: Record<LoadSource, number> = { hr: 0, rpe: 0, guess: 0 };
  let sessions = 0;
  let hrUnused = 0;
  let first: string | null = null;
  const inRange = activities.filter((a) => a.date >= start && a.date <= to);
  const scale = ratingScale(inRange, hr);
  for (const a of inRange) {
    const s = sessionLoad(a, hr);
    // The top of the scale stays 10; strength and swimming never have heart rate, so their ratings have no other scale to match.
    const factor = scale !== null && s.source === "rpe" && HR_LOAD_SPORTS.has(a.sport) ? Math.min(scale, HR_LOAD_RULES.maxEffort / (a.rpe as number)) : 1;
    byDay.set(a.date, (byDay.get(a.date) ?? 0) + s.load * factor);
    if (first === null || a.date < first) first = a.date;
    if (a.date >= from) {
      sessions += 1;
      sources[s.source] += 1;
      if (s.source !== "hr" && hasLoadHr(a)) hrUnused += 1;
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
  return { points, estimated: sources.guess, sessions, sources, hrUnused, ratingScale: scale, historyDays: first === null ? 0 : daysBetween(first, to) + 1 };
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

/** Fitness, fatigue and form are shown only once there is enough history to read them (#2445). */
export function showsLoadNumbers(state: LoadState): boolean {
  return state !== "noData" && state !== "building";
}

/** Full weeks of history gathered so far, while there are fewer than the four the assessment needs; else null. */
export function loadWeeksCollected(historyDays: number): { done: number; of: number } | null {
  return historyDays > 0 && historyDays < MIN_HISTORY_DAYS ? { done: Math.floor(historyDays / 7), of: MIN_HISTORY_DAYS / 7 } : null;
}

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

/** True when the oldest of these trainings (up to `today`) is less than four weeks old; false for none at all. */
export function hasShortLoadHistory(activities: readonly { date: string }[], today: string): boolean {
  let first: string | null = null;
  for (const a of activities) if (a.date <= today && (first === null || a.date < first)) first = a.date;
  return first !== null && daysBetween(first, today) + 1 < MIN_HISTORY_DAYS;
}

/**
 * Load status for `today` from per-day run totals (date + seconds), e.g. the phone/web `executed` list.
 * RPE and heart rate are unknown there, so every session load is estimated. `extra` adds other sessions as they are (e.g. strength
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
