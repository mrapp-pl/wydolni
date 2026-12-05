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
  targetMl: number;
  days?: number;
}

/** Last N days (default 7, oldest first) of water against the target, with gaps and training markers. */
export function waterStrip({ endDate, water, trainingDates, targetMl, days = 7 }: WaterStripInput): WaterStripDay[] {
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
    const progress = ml !== null ? waterProgress(ml, targetMl) : null;
    result.push({
      date,
      ml,
      ratio: progress && targetMl > 0 ? progress.ratio : null,
      reached: progress?.reached ?? false,
      isToday: date === endDate,
      training: training.has(date),
    });
  }
  return result;
}
