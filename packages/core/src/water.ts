// Woda: cel dzienny z masy ciała (domyślnie 33 ml/kg, zalecany zakres 30–35 ml/kg) i licznik ml/szklanek.
// Wysiłek i upał zwiększają potrzeby — cel to punkt wyjścia, nie norma medyczna.

import { addDays } from "./calendar";

export const WATER = {
  defaultMlPerKg: 33,
  rangeMlPerKg: { min: 30, max: 35 },
  /** zakres ustawienia w module (ml/kg) */
  settingMlPerKg: { min: 20, max: 50 },
  glassMl: 250,
  quickAddMl: [250, 500] as readonly number[],
  /** górna granica licznika dnia (literówka „25000” nie przejdzie) */
  maxDayMl: 10_000,
  /** cel zaokrąglamy do 50 ml */
  stepMl: 50,
} as const;

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

/** Cel dzienny w ml (zaokrąglony do 50 ml); 0, gdy brak wagi. */
export function waterTarget(weightKg: number | null, mlPerKg: number = WATER.defaultMlPerKg): number {
  if (weightKg === null || !(weightKg > 0)) return 0;
  const { min, max } = WATER.settingMlPerKg;
  const perKg = Number.isFinite(mlPerKg) ? Math.min(max, Math.max(min, mlPerKg)) : WATER.defaultMlPerKg;
  return roundTo(weightKg * perKg, WATER.stepMl);
}

/** Training-day water top-up: bounded, from what the day holds (run km, hard day kind, strength minutes). */
export const WATER_TRAINING = {
  mlPerKm: 30,
  mlPerStrengthMin: 5,
  hardDayExtraMl: 100,
  maxBonusMl: 750,
  /** below this the top-up is not worth a line (and the target stays the plain one) */
  minBonusMl: 100,
} as const;

export interface WaterTrainingInput {
  /** run distance of the day in km (journal, manual or plan); 0 = none */
  runKm: number;
  /** strength minutes of the day; 0 = none */
  strengthMin?: number;
  /** a long run or a quality session adds a little extra */
  hard?: boolean;
}

/** Extra ml on a long or hard training day, rounded to 50 ml and capped at 750; 0 on rest and short easy days. */
export function waterTrainingBonus({ runKm, strengthMin = 0, hard = false }: WaterTrainingInput): number {
  const km = Number.isFinite(runKm) && runKm > 0 ? runKm : 0;
  const min = Number.isFinite(strengthMin) && strengthMin > 0 ? strengthMin : 0;
  if (km === 0 && min === 0) return 0;
  const raw = km * WATER_TRAINING.mlPerKm + min * WATER_TRAINING.mlPerStrengthMin + (hard ? WATER_TRAINING.hardDayExtraMl : 0);
  if (raw < WATER_TRAINING.minBonusMl) return 0;
  return Math.min(WATER_TRAINING.maxBonusMl, roundTo(raw, WATER.stepMl));
}

/** Zalecany zakres (30–35 ml/kg) w ml, do podpowiedzi przy ustawieniu. */
export function waterRange(weightKg: number): { min: number; max: number } {
  return {
    min: roundTo(weightKg * WATER.rangeMlPerKg.min, WATER.stepMl),
    max: roundTo(weightKg * WATER.rangeMlPerKg.max, WATER.stepMl),
  };
}

/** Nowa wartość licznika po dodaniu (albo odjęciu) ml — nigdy poniżej 0 ani powyżej maxDayMl. */
export function addWater(currentMl: number, deltaMl: number): number {
  const next = Math.round((Number.isFinite(currentMl) ? currentMl : 0) + (Number.isFinite(deltaMl) ? deltaMl : 0));
  return Math.min(WATER.maxDayMl, Math.max(0, next));
}

export interface WaterProgress {
  ml: number;
  target: number;
  /** 0…1+ (nadwyżka > 1); 0, gdy brak celu */
  ratio: number;
  remaining: number;
  /** pełne szklanki po 250 ml (do zapisu „6 szklanek”) */
  glasses: number;
  reached: boolean;
}

export function waterProgress(ml: number, target: number): WaterProgress {
  const safe = Math.max(0, ml);
  return {
    ml: safe,
    target,
    ratio: target > 0 ? safe / target : 0,
    remaining: Math.max(0, target - safe),
    glasses: Math.floor(safe / WATER.glassMl),
    reached: target > 0 && safe >= target,
  };
}

export interface WaterStripDay {
  date: string;
  /** null = nothing logged that day (shown as a gap, never as zero) */
  ml: number | null;
  /** 0…1+ against the target; null when there is no value or no target */
  ratio: number | null;
  reached: boolean;
  isToday: boolean;
  /** the day had at least one workout */
  training: boolean;
}

export interface WaterStripInput {
  /** last day of the strip (usually today), YYYY-MM-DD */
  endDate: string;
  /** stored water values by day; days without a row are gaps */
  water: { day: string; ml: number }[];
  /** dates with at least one workout */
  trainingDates: readonly string[];
  /** target of the last day (`endDate`) */
  targetMl: number;
  /** target of the other days when it differs, e.g. without the training top-up of `endDate`; default `targetMl` */
  otherDaysTargetMl?: number;
  days?: number;
}

/** Last N days (default 7, oldest first) of water against the target, with gaps and training markers. */
export function waterStrip({ endDate, water, trainingDates, targetMl, otherDaysTargetMl = targetMl, days = 7 }: WaterStripInput): WaterStripDay[] {
  const byDay = new Map<string, number>();
  for (const { day, ml } of water) {
    if (Number.isFinite(ml) && ml >= 0) byDay.set(day, Math.min(WATER.maxDayMl, ml));
  }
  const training = new Set(trainingDates);
  const count = Math.max(1, Math.floor(days));
  const result: WaterStripDay[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = addDays(endDate, -i);
    const ml = byDay.get(date) ?? null;
    const target = date === endDate ? targetMl : otherDaysTargetMl;
    const progress = ml !== null ? waterProgress(ml, target) : null;
    result.push({
      date,
      ml,
      ratio: progress && target > 0 ? progress.ratio : null,
      reached: progress?.reached ?? false,
      isToday: date === endDate,
      training: training.has(date),
    });
  }
  return result;
}

/** Logged days needed before the weekly water line appears (thinner data would mislead). */
export const WATER_WEEK_MIN_DAYS = 4;

export interface WaterWeekInput {
  /** the days of the week to summarise (YYYY-MM-DD, usually 7) */
  dates: readonly string[];
  /** stored water values by day; days without a row count as not logged */
  water: readonly { day: string; ml: number }[];
  /** the user's own daily target in ml; 0 = unknown */
  targetMl: number;
  /** targets by day when they differ (training top-up); a day without one uses `targetMl` */
  dayTargets?: ReadonlyMap<string, number>;
  /** days with a long run (a gentle note appears only for these, only with enough logged days) */
  longRunDates?: readonly string[];
}

export interface WaterWeekSummary {
  loggedDays: number;
  totalDays: number;
  avgMl: number;
  /** average target of the logged days; 0 = no target known (show the average only) */
  targetMl: number;
  /** logged days that reached their own target (0 when there is no target) */
  daysReached: number;
  /** average on logged long-run days, only when it is below the target; otherwise null */
  longRunBelowMl: number | null;
}

/** Weekly water summary from the user's own logs; null when fewer than `WATER_WEEK_MIN_DAYS` days were logged. */
export function waterWeekSummary({ dates, water, targetMl, dayTargets, longRunDates = [] }: WaterWeekInput): WaterWeekSummary | null {
  const week = new Set(dates);
  const byDay = new Map<string, number>();
  for (const { day, ml } of water) {
    if (week.has(day) && Number.isFinite(ml) && ml >= 0) byDay.set(day, Math.min(WATER.maxDayMl, ml));
  }
  if (byDay.size < WATER_WEEK_MIN_DAYS) return null;
  const target = Number.isFinite(targetMl) && targetMl > 0 ? targetMl : 0;
  const values = [...byDay.values()];
  const avg = (list: number[]) => list.reduce((s, v) => s + v, 0) / list.length;
  const targetOf = (day: string) => dayTargets?.get(day) ?? target;
  const longDays = longRunDates.filter((d) => byDay.has(d));
  const longAvg = longDays.length > 0 ? avg(longDays.map((d) => byDay.get(d) as number)) : null;
  return {
    loggedDays: byDay.size,
    totalDays: dates.length,
    avgMl: roundTo(avg(values), 10),
    targetMl: target > 0 ? roundTo(avg([...byDay.keys()].map(targetOf)), WATER.stepMl) : 0,
    daysReached: target > 0 ? [...byDay].filter(([day, v]) => v >= targetOf(day)).length : 0,
    longRunBelowMl: target > 0 && longAvg !== null && longAvg < avg(longDays.map(targetOf)) ? roundTo(longAvg, 10) : null,
  };
}
