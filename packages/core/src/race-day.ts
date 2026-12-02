// Plan dnia startu z godzinami: kolacja dzień przed, pobudka, śniadanie ~3 h przed, kawa ~2,5 h,
// płyny do 2 h przed, nic gęstego w ostatnich 90 min, rozgrzewka wg dystansu, strefa startowa.
// Start po południu lub wieczorem: posiłki co 3–4 h, ostatni większy ~4 h przed.
// Godziny jako "HH:MM" liczone arytmetycznie od godziny startu (bez stref — wszystko w czasie lokalnym startu).

import { raceKind, type RaceKind } from "./generator";

export type RaceDayKind =
  | "dinner"
  | "wake"
  | "breakfast"
  | "meal"
  | "snack"
  | "coffee"
  | "fluids"
  | "cutoff"
  | "arrive"
  | "preFuel"
  | "warmup"
  | "corral"
  | "start";

export interface RaceDayItem {
  kind: RaceDayKind;
  /** minuty względem startu (ujemne = przed) */
  offsetMin: number;
  /** godzina lokalna "HH:MM" */
  time: string;
  /** -1 = dzień przed startem */
  dayOffset: number;
  /** węglowodany posiłku (g) */
  carbsG?: { min: number; max: number };
  /** kofeina (mg) */
  caffeineMg?: number;
  /** płyny (ml) */
  fluidsMl?: { min: number; max: number };
  /** czas trwania (min), np. rozgrzewki */
  durationMin?: number;
  /** lżejszy posiłek (za mało czasu przed wczesnym startem) */
  light?: boolean;
}

/** Parametry planu (domyślne wg zasad startowych; wszystkie do nadpisania). */
export const RACE_DAY_DEFAULTS = {
  breakfastBeforeMin: 180,
  /** najwcześniejsza rozsądna pobudka; gdy śniadanie 3 h przed wypada wcześniej — krótszy odstęp */
  earliestWake: "05:00",
  wakeBeforeBreakfastMin: 30,
  /** minimalny odstęp śniadanie → start (lżejsze śniadanie) */
  minBreakfastBeforeMin: 120,
  coffeeBeforeMin: 150,
  fluidsUntilBeforeMin: 120,
  fluidsMl: { min: 400, max: 500 },
  /** nic gęstego ani słodkiego (kolka) */
  cutoffBeforeMin: 90,
  arriveBeforeMin: 60,
  /** izotonik/żel przed startem tylko na biegi ≥ 60 min */
  preFuelBeforeMin: 45,
  preFuelCarbsG: { min: 20, max: 25 },
  corralBeforeMin: 15,
  /** start od tej godziny = „popołudniowy”: posiłki w ciągu dnia zamiast śniadania 3 h przed */
  lateStartFrom: "14:00",
  lastMealBeforeMinLate: 240,
  mealEveryMinLate: 210,
  firstMealLate: "08:00",
  snackBeforeMinLate: 150,
  dinnerDayBefore: "18:30",
  /** g węglowodanów/kg w śniadaniu: krótki bieg vs ≥ 90 min */
  breakfastCarbsPerKg: { short: { min: 1, max: 1.5 }, long: { min: 1.5, max: 2.5 } },
  /** bez masy ciała: protokół 5K/10K */
  breakfastCarbsG: { min: 75, max: 110 },
  snackCarbsG: { min: 30, max: 50 },
} as const;

type Widen<T> = T extends number ? number : T extends string ? string : { -readonly [K in keyof T]: Widen<T[K]> };
export type RaceDayOptions = Widen<typeof RACE_DAY_DEFAULTS>;

/** Rozgrzewka wg dystansu: długość (min) i koniec przed strzałem startera (min). */
export const WARMUP: Record<RaceKind, { durationMin: number; endsBeforeMin: number }> = {
  "5k": { durationMin: 25, endsBeforeMin: 15 },
  "10k": { durationMin: 20, endsBeforeMin: 15 },
  hm: { durationMin: 15, endsBeforeMin: 15 },
  marathon: { durationMin: 10, endsBeforeMin: 15 },
};

const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** "HH:MM" → minuty od północy; null dla niepoprawnej godziny. */
export function parseClockTime(value: string): number | null {
  const m = TIME_RE.exec(value.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Minuty od północy (także ujemne lub ≥ 24 h) → godzina i przesunięcie dnia. */
export function clockAt(minutes: number): { time: string; dayOffset: number } {
  const dayOffset = Math.floor(minutes / 1440);
  const m = Math.round(minutes - dayOffset * 1440);
  const h = Math.floor(m / 60) % 24;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { time: `${pad(h)}:${pad(m % 60)}`, dayOffset: dayOffset + (m >= 1440 ? 1 : 0) };
}

/** "9:00" → "09:00"; null dla niepoprawnej godziny (jedna implementacja dla web i mobile). */
export function normalizeClockTime(value: string): string | null {
  const minutes = parseClockTime(value);
  return minutes === null ? null : clockAt(minutes).time;
}

export interface RaceDayInput {
  /** godzina startu "HH:MM" */
  startTime: string;
  distanceKm: number;
  /** przewidywany czas (s) — decyduje o izotoniku przed startem i porcji śniadania */
  expectedS?: number;
  weightKg?: number;
  /** kofeina z kawy rano (mg); 0 = bez kawy */
  coffeeCaffeineMg?: number;
  options?: Partial<RaceDayOptions>;
}

const round5 = (x: number) => Math.round(x / 5) * 5;

/** Plan dnia startu posortowany po czasie; null dla niepoprawnej godziny lub dystansu. */
export function raceDayPlan(input: RaceDayInput): RaceDayItem[] | null {
  const start = parseClockTime(input.startTime);
  if (start === null || !(input.distanceKm > 0)) return null;
  const o: RaceDayOptions = { ...RACE_DAY_DEFAULTS, ...input.options };
  const kind = raceKind(input.distanceKm);
  const minutes = input.expectedS && input.expectedS > 0 ? input.expectedS / 60 : null;
  const longRace = minutes !== null ? minutes >= 90 : kind === "hm" || kind === "marathon";
  const items: RaceDayItem[] = [];
  const add = (kindName: RaceDayKind, offsetMin: number, extra: Partial<RaceDayItem> = {}) =>
    items.push({ kind: kindName, offsetMin, ...clockAt(start + offsetMin), ...extra });

  const perKg = longRace ? o.breakfastCarbsPerKg.long : o.breakfastCarbsPerKg.short;
  const mealCarbs =
    input.weightKg && input.weightKg > 0
      ? { min: round5(perKg.min * input.weightKg), max: round5(perKg.max * input.weightKg) }
      : { ...o.breakfastCarbsG };

  const lateFrom = parseClockTime(o.lateStartFrom) ?? 14 * 60;
  if (start >= lateFrom) {
    // start popołudniowy/wieczorny: posiłki co 3–4 h, ostatni większy ~4 h przed, potem mała przekąska
    const firstMeal = parseClockTime(o.firstMealLate) ?? 8 * 60;
    const last = -o.lastMealBeforeMinLate;
    const meals: number[] = [];
    for (let at = last; start + at >= firstMeal; at -= o.mealEveryMinLate) meals.unshift(at);
    if (meals.length === 0) meals.push(last);
    add("wake", meals[0]! - o.wakeBeforeBreakfastMin);
    meals.forEach((at, i) => add(i === 0 ? "breakfast" : "meal", at, i === meals.length - 1 ? { carbsG: mealCarbs } : {}));
    add("snack", -o.snackBeforeMinLate, { carbsG: { ...o.snackCarbsG }, light: true });
  } else {
    add("dinner", (parseClockTime(o.dinnerDayBefore) ?? 18 * 60 + 30) - start - 1440);
    const earliestWake = parseClockTime(o.earliestWake) ?? 5 * 60;
    let breakfast = -o.breakfastBeforeMin;
    let light = false;
    if (start + breakfast - o.wakeBeforeBreakfastMin < earliestWake) {
      breakfast = Math.min(-o.minBreakfastBeforeMin, earliestWake + o.wakeBeforeBreakfastMin - start);
      light = true;
    }
    add("wake", breakfast - o.wakeBeforeBreakfastMin);
    add(
      "breakfast",
      breakfast,
      light ? { carbsG: { min: round5(mealCarbs.min * 0.6), max: round5(mealCarbs.max * 0.6) }, light: true } : { carbsG: mealCarbs },
    );
  }

  const coffee = input.coffeeCaffeineMg ?? 0;
  if (coffee > 0) add("coffee", -o.coffeeBeforeMin, { caffeineMg: Math.round(coffee) });
  add("fluids", -o.fluidsUntilBeforeMin, { fluidsMl: { ...o.fluidsMl } });
  add("cutoff", -o.cutoffBeforeMin);
  add("arrive", -o.arriveBeforeMin);
  if (minutes === null ? kind !== "5k" && kind !== "10k" : minutes >= 60) {
    add("preFuel", -o.preFuelBeforeMin, { carbsG: { ...o.preFuelCarbsG } });
  }
  const w = WARMUP[kind];
  add("warmup", -(w.endsBeforeMin + w.durationMin), { durationMin: w.durationMin });
  add("corral", -o.corralBeforeMin);
  add("start", 0);

  const order: RaceDayKind[] = ["dinner", "wake", "breakfast", "meal", "coffee", "snack", "fluids", "cutoff", "arrive", "preFuel", "warmup", "corral", "start"];
  return items.sort((a, b) => a.offsetMin - b.offsetMin || order.indexOf(a.kind) - order.indexOf(b.kind));
}
