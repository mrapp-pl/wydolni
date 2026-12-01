// Woda: cel dzienny z masy ciała (domyślnie 33 ml/kg, zalecany zakres 30–35 ml/kg) i licznik ml/szklanek.
// Wysiłek i upał zwiększają potrzeby — cel to punkt wyjścia, nie norma medyczna.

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
