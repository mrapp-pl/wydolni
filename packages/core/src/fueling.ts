// Planer fuelingu na trasie: cel węglowodanów na godzinę wg czasu wysiłku, płyny i sód (zakresy),
// kofeina (mg/kg z limitem) — rozpisane w sztukach produktów wybranych przez biegacza i nałożone na trasę
// (km z planu tempa, punkty odżywcze, bez żelu na stromym podbiegu). Liczby i zasady tylko tutaj.
//
// Źródła zakresów: ACSM/ISSN (CHO 30–60 g/h dla 1–2,5 h, 60–90 g/h powyżej przy treningu jelit),
// płyny 400–800 ml/h wg pragnienia, sód 300–600 mg/h; kofeina 3–6 mg/kg (EFSA: ≤ 200 mg jednorazowo
// i ≤ 400 mg na dobę bez obaw u zdrowych dorosłych). Wartości do nadpisania w parametrach.

import { type CourseProfile, COURSE_DEFAULTS, gradeAt } from "./course";
import type { PacingRow } from "./race-plan";
import { round1 } from "./round";

export type FuelKind = "gel" | "drink" | "chew" | "bar";

/** Produkt biegacza (żel, izotonik…) — wartości na jedną sztukę/porcję. */
export interface FuelProduct {
  id: string;
  /** nazwa użytkownika; produkty domyślne mają nazwę w tłumaczeniach (po id) */
  name?: string;
  kind: FuelKind;
  carbsG: number;
  sodiumMg: number;
  caffeineMg: number;
  /** objętość porcji napoju (ml) */
  volumeMl?: number;
}

/** Produkty domyślne bez marek (typowe wartości z etykiet); własne biegacz dodaje sam. */
export const DEFAULT_FUEL_PRODUCTS: readonly FuelProduct[] = [
  { id: "default-gel-25", kind: "gel", carbsG: 25, sodiumMg: 50, caffeineMg: 0 },
  { id: "default-gel-40", kind: "gel", carbsG: 40, sodiumMg: 100, caffeineMg: 0 },
  { id: "default-gel-caffeine", kind: "gel", carbsG: 25, sodiumMg: 50, caffeineMg: 75 },
  { id: "default-drink-500", kind: "drink", carbsG: 30, sodiumMg: 250, caffeineMg: 0, volumeMl: 500 },
  { id: "default-chews", kind: "chew", carbsG: 24, sodiumMg: 80, caffeineMg: 0 },
];

export type FuelingClass = "none" | "mid" | "long";

export const FUELING_DEFAULTS = {
  /** krócej: bez węglowodanów w trakcie (ew. płukanie ust) */
  noneUnderMin: 60,
  /** 60–150 min */
  midUnderMin: 150,
  carbsPerHourG: { mid: { min: 30, max: 60 }, long: { min: 60, max: 90 } },
  /** twardy sufit wyboru użytkownika (g/h) */
  maxCarbsPerHourG: 120,
  fluidsMlPerHour: { min: 400, max: 800 },
  sodiumMgPerHour: { min: 300, max: 600 },
  caffeineMgPerKg: { min: 3, max: 6 },
  /** kofeina łącznie w dniu startu nie więcej niż (mg) */
  caffeineMaxMg: 400,
  /** kofeina w trakcie — od tego ułamka czasu biegu (działa po ~45–60 min) */
  caffeineFromFraction: 0.4,
  firstAtMin: 20,
  lastBeforeFinishMin: 15,
  /** jak daleko (m) wolno przesunąć żel ze stromego podbiegu albo do punktu odżywczego */
  shiftWindowM: 800,
  /** punkt odżywczy co tyle km (gdy organizator nie podał) */
  aidEveryKm: 5,
} as const;

type Widen<T> = T extends number ? number : { -readonly [K in keyof T]: Widen<T[K]> };
/** Parametry planera (liczby do nadpisania). */
export type FuelingOptions = Widen<typeof FUELING_DEFAULTS>;

/** Klasa wysiłku i zalecany zakres węglowodanów (g/h). */
export function carbsTarget(expectedS: number, options: FuelingOptions = FUELING_DEFAULTS): {
  cls: FuelingClass;
  range: { min: number; max: number } | null;
  /** propozycja (środek zakresu, co 5 g) */
  suggestedG: number;
} {
  const min = expectedS / 60;
  if (!(min >= options.noneUnderMin)) return { cls: "none", range: null, suggestedG: 0 };
  const cls: FuelingClass = min < options.midUnderMin ? "mid" : "long";
  const range = options.carbsPerHourG[cls];
  return { cls, range: { ...range }, suggestedG: Math.round((range.min + range.max) / 2 / 5) * 5 };
}

/** Punkty odżywcze co `everyKm` (bez mety); krótsze biegi nie mają punktów. */
export function defaultAidStations(distanceKm: number, everyKm: number = FUELING_DEFAULTS.aidEveryKm): number[] {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(everyKm) || everyKm <= 0) return [];
  if (distanceKm / everyKm > 1000) return [];
  const out: number[] = [];
  for (let km = everyKm; km < distanceKm - 1; km += everyKm) out.push(km);
  return out;
}

export interface FuelIntake {
  /** minuta biegu */
  minute: number;
  /** km trasy */
  km: number;
  productId: string;
  carbsG: number;
  sodiumMg: number;
  caffeineMg: number;
  /** przesunięty ze stromego podbiegu */
  movedFromSteep: boolean;
  /** przy punkcie odżywczym (km punktu) */
  aidStationKm: number | null;
  /** nachylenie w miejscu (%) gdy znamy profil */
  gradePct: number | null;
}

export type FuelWarning =
  | "noProducts"
  /** wybrane tylko produkty z kofeiną, a kofeina w trakcie wyłączona — nie rozpisujemy ich po cichu */
  | "onlyCaffeinated"
  | "aboveRange"
  | "belowRange"
  | "gutTraining"
  | "caffeineOverLimit"
  | "caffeineSingleDose"
  | "sodiumLow";

export interface FuelPlan {
  cls: FuelingClass;
  durationMin: number;
  range: { min: number; max: number } | null;
  /** cel wybrany (g/h) */
  targetPerHourG: number;
  intakes: FuelIntake[];
  totalCarbsG: number;
  /** faktycznie z planu (g/h) */
  plannedPerHourG: number;
  fluidsMl: { min: number; max: number } | null;
  sodiumMg: { min: number; max: number } | null;
  plannedSodiumMg: number;
  caffeine: {
    /** zakres zalecany (mg) wg masy ciała; null bez masy */
    rangeMg: { min: number; max: number } | null;
    /** limit (mg) — mniejszy z 6 mg/kg i dobowego */
    limitMg: number;
    beforeMg: number;
    duringMg: number;
    totalMg: number;
  };
  warnings: FuelWarning[];
}

export interface FuelPlanInput {
  expectedS: number;
  distanceKm: number;
  /** produkty do użycia w trakcie (kolejność = kolejność rotacji) */
  products: readonly FuelProduct[];
  weightKg?: number;
  /** cel g/h; domyślnie propozycja z zakresu */
  carbsPerHourG?: number;
  /** kofeina w trakcie (produkty z kofeiną) */
  caffeine?: boolean;
  /** kofeina przed startem, np. kawa (mg) — liczy się do limitu */
  caffeineBeforeMg?: number;
  /** docelowa kofeina łącznie (mg/kg), domyślnie 3 */
  caffeineMgPerKg?: number;
  /** plan tempa (km ↔ czas); bez niego — równe tempo */
  pacing?: readonly PacingRow[];
  profile?: CourseProfile | null;
  /** punkty odżywcze (km) */
  aidStationsKm?: readonly number[];
  options?: Partial<FuelingOptions>;
}

/** Czas (s) → km z planu tempa (interpolacja liniowa w odcinku). */
function kmAt(seconds: number, pacing: readonly PacingRow[] | undefined, distanceKm: number, totalS: number): number {
  if (!pacing || pacing.length === 0) return (seconds / totalS) * distanceKm;
  let prevS = 0;
  let prevKm = 0;
  for (const row of pacing) {
    if (seconds <= row.cumulativeS) {
      const span = row.cumulativeS - prevS;
      return prevKm + (span > 0 ? ((seconds - prevS) / span) * (row.marker - prevKm) : 0);
    }
    prevS = row.cumulativeS;
    prevKm = row.marker;
  }
  return distanceKm;
}

/** km → czas (s) z planu tempa. */
function secondsAt(km: number, pacing: readonly PacingRow[] | undefined, distanceKm: number, totalS: number): number {
  if (!pacing || pacing.length === 0) return (km / distanceKm) * totalS;
  let prevS = 0;
  let prevKm = 0;
  for (const row of pacing) {
    if (km <= row.marker) {
      const span = row.marker - prevKm;
      return prevS + (span > 0 ? ((km - prevKm) / span) * (row.cumulativeS - prevS) : 0);
    }
    prevS = row.cumulativeS;
    prevKm = row.marker;
  }
  return totalS;
}

/**
 * Plan fuelingu w sztukach. Liczba sztuk: najmniejsza, przy której g/h osiąga cel (z tolerancją pół
 * sztuki), rozłożona równo między 20. minutą a 15 min przed metą. Produkty rotują w podanej kolejności;
 * z kofeiną — od ~40% czasu, najbliżej dawki docelowej (nigdy ponad limit). Potem każdy punkt nakładamy
 * na trasę: przyciągamy do punktu odżywczego (żel popijamy wodą) i zsuwamy ze stromego podbiegu.
 */
export function fuelPlan(input: FuelPlanInput): FuelPlan {
  const o: FuelingOptions = { ...FUELING_DEFAULTS, ...input.options };
  const totalS = input.expectedS;
  const durationMin = totalS / 60;
  const target = carbsTarget(totalS, o);
  const weight = input.weightKg && input.weightKg > 0 ? input.weightKg : null;
  const limitMg = Math.min(o.caffeineMaxMg, weight ? o.caffeineMgPerKg.max * weight : o.caffeineMaxMg);
  const rangeMg = weight ? { min: Math.round(o.caffeineMgPerKg.min * weight), max: Math.round(Math.min(limitMg, o.caffeineMgPerKg.max * weight)) } : null;
  const beforeMg = Math.max(0, input.caffeineBeforeMg ?? 0);
  const warnings: FuelWarning[] = [];
  const hours = durationMin / 60;

  const empty = (perHour: number): FuelPlan => ({
    cls: target.cls,
    durationMin,
    range: target.range,
    targetPerHourG: perHour,
    intakes: [],
    totalCarbsG: 0,
    plannedPerHourG: 0,
    fluidsMl: target.cls === "none" ? null : { min: Math.round(o.fluidsMlPerHour.min * hours), max: Math.round(o.fluidsMlPerHour.max * hours) },
    sodiumMg: target.cls === "none" ? null : { min: Math.round(o.sodiumMgPerHour.min * hours), max: Math.round(o.sodiumMgPerHour.max * hours) },
    plannedSodiumMg: 0,
    caffeine: { rangeMg, limitMg, beforeMg, duringMg: 0, totalMg: beforeMg },
    warnings,
  });

  if (!(totalS > 0) || !(input.distanceKm > 0) || target.cls === "none") {
    if (beforeMg > limitMg) warnings.push("caffeineOverLimit");
    return empty(0);
  }

  const perHour = Math.min(o.maxCarbsPerHourG, Math.max(0, input.carbsPerHourG ?? target.suggestedG));
  if (target.range && perHour > target.range.max) warnings.push(perHour > o.carbsPerHourG.long.max ? "gutTraining" : "aboveRange");
  if (target.range && perHour > 0 && perHour < target.range.min) warnings.push("belowRange");

  const usable = input.products.filter((p) => p.carbsG > 0);
  if (usable.length === 0 || perHour === 0) {
    if (usable.length === 0 && perHour > 0) warnings.push("noProducts");
    if (beforeMg > limitMg) warnings.push("caffeineOverLimit");
    return empty(perHour);
  }
  const plain = usable.filter((p) => p.caffeineMg <= 0);
  const caffeinated = usable.filter((p) => p.caffeineMg > 0);
  if (plain.length === 0 && !input.caffeine) {
    warnings.push("onlyCaffeinated");
    if (beforeMg > limitMg) warnings.push("caffeineOverLimit");
    return empty(perHour);
  }
  const base = plain.length > 0 ? plain : usable;

  const first = o.firstAtMin;
  const last = Math.max(first, durationMin - o.lastBeforeFinishMin);
  const goalG = (perHour * durationMin) / 60;

  // liczba sztuk: rotacja bazowa, dokładamy, dopóki brakuje więcej niż pół następnej sztuki
  const slots: FuelProduct[] = [];
  let sum = 0;
  while (slots.length < 60) {
    const next = base[slots.length % base.length]!;
    if (goalG - sum <= next.carbsG / 2) break;
    slots.push(next);
    sum += next.carbsG;
  }
  if (slots.length === 0) slots.push(base[0]!);

  const step = slots.length === 1 ? 0 : (last - first) / (slots.length - 1);
  const minutes = slots.map((_, i) => (slots.length === 1 ? Math.min(last, Math.max(first, durationMin / 2)) : first + i * step));

  // kofeina w trakcie: zamieniamy sztuki od ~40% czasu, póki łącznie (z kawą) zbliża się to do dawki docelowej
  if (input.caffeine && caffeinated.length > 0) {
    const goalMg = Math.min(limitMg, weight ? (input.caffeineMgPerKg ?? o.caffeineMgPerKg.min) * weight : 200);
    let total = beforeMg;
    let c = 0;
    for (let i = 0; i < slots.length; i++) {
      if (minutes[i]! < durationMin * o.caffeineFromFraction) continue;
      const product = caffeinated[c % caffeinated.length]!;
      // dokładamy, gdy suma zbliża się do dawki docelowej, i nigdy ponad limit (6 mg/kg, 400 mg)
      const next = total + product.caffeineMg;
      if (next > limitMg + 1e-9 || Math.abs(next - goalMg) > Math.abs(total - goalMg)) break;
      slots[i] = product;
      total += product.caffeineMg;
      c += 1;
    }
  }

  const steep = COURSE_DEFAULTS.steepGradePct;
  const aid = [...(input.aidStationsKm ?? [])].filter((k) => k > 0 && k < input.distanceKm).sort((a, b) => a - b);
  const windowKm = o.shiftWindowM / 1000;
  const firstKm = kmAt(first * 60, input.pacing, input.distanceKm, totalS);
  const lastKm = kmAt(last * 60, input.pacing, input.distanceKm, totalS);
  const isSteep = (km: number) => (input.profile ? gradeAt(input.profile, km * 1000) >= steep : false);

  const intakes: FuelIntake[] = slots.map((product, i) => {
    let km = kmAt(minutes[i]! * 60, input.pacing, input.distanceKm, totalS);
    let aidKm: number | null = null;
    // punkt odżywczy w zasięgu — żel tuż przed nim (100 m), żeby popić wodą
    const near = aid.filter((a) => Math.abs(a - 0.1 - km) <= windowKm && a - 0.1 >= firstKm - 1e-9 && a - 0.1 <= lastKm + 1e-9 && !isSteep(a - 0.1));
    if (near.length > 0) {
      const best = near.reduce((x, y) => (Math.abs(y - km) < Math.abs(x - km) ? y : x));
      km = best - 0.1;
      aidKm = best;
    }
    let moved = false;
    if (isSteep(km)) {
      // najbliższe miejsce bez stromego podbiegu w oknie (co 100 m, najpierw wcześniej — przed podbiegiem)
      for (let d = 0.1; d <= windowKm + 1e-9; d += 0.1) {
        const before = km - d;
        const after = km + d;
        if (before >= firstKm && !isSteep(before)) {
          km = before;
          moved = true;
          break;
        }
        if (after <= lastKm && !isSteep(after)) {
          km = after;
          moved = true;
          break;
        }
      }
      if (moved) aidKm = null;
    }
    km = round1(km);
    return {
      minute: secondsAt(km, input.pacing, input.distanceKm, totalS) / 60,
      km,
      productId: product.id,
      carbsG: product.carbsG,
      sodiumMg: product.sodiumMg,
      caffeineMg: product.caffeineMg,
      movedFromSteep: moved,
      aidStationKm: aidKm,
      gradePct: input.profile ? round1(gradeAt(input.profile, km * 1000)) : null,
    };
  });

  const totalCarbsG = intakes.reduce((s, x) => s + x.carbsG, 0);
  const plannedSodiumMg = intakes.reduce((s, x) => s + x.sodiumMg, 0);
  const duringMg = intakes.reduce((s, x) => s + x.caffeineMg, 0);
  const plan = empty(perHour);
  plan.intakes = intakes;
  plan.totalCarbsG = totalCarbsG;
  plan.plannedPerHourG = totalCarbsG / hours;
  plan.plannedSodiumMg = plannedSodiumMg;
  plan.caffeine = { rangeMg, limitMg, beforeMg, duringMg, totalMg: beforeMg + duringMg };
  if (beforeMg + duringMg > limitMg) warnings.push("caffeineOverLimit");
  if (intakes.some((x) => x.caffeineMg > 200) || beforeMg > 200) warnings.push("caffeineSingleDose");
  if (plan.sodiumMg && plannedSodiumMg < plan.sodiumMg.min) warnings.push("sodiumLow");
  return plan;
}
