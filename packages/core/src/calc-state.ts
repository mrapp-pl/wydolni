// Stan kalkulatora w adresie URL („Udostępnij wynik”): tylko pola znanego kalkulatora, każde sprawdzone
// tym samym parserem co formularz (parseClock / parseDecimal). Złe lub obce parametry są po cichu
// pomijane i zastępowane wartością domyślną — link od obcej osoby nigdy nie wywala kalkulatora.
// Import: `@wydolni/core/calc-state`. Bez zależności od UI i serwera.

import { isIsoDate } from "./calendar";
import { parseClock, parseDecimal, parseTimeOfDay, RACE_DISTANCES } from "./calculators";

export type CalcStateId =
  | "pace"
  | "predict"
  | "marathon"
  | "trainingPaces"
  | "hrZones"
  | "pbGap"
  | "cooper"
  | "runKcal"
  | "course"
  | "carbo"
  | "gels"
  | "taper"
  | "annualGoal"
  | "monthChallenge"
  | "midRace"
  | "handicap"
  | "personalExponent"
  | "resultCompare"
  | "raceMorning"
  | "raceWeek"
  | "spectator"
  | "negativeSplit";

type FieldSpec =
  | { kind: "oneOf"; values: readonly string[]; default: string }
  | { kind: "clock" | "decimal" | "int" | "tod" | "list" | "date"; default: string }
  | { kind: "bool"; default: "0" | "1" };

const oneOf = (values: readonly string[], def = values[0]!): FieldSpec => ({ kind: "oneOf", values, default: def });
const clock = (def = ""): FieldSpec => ({ kind: "clock", default: def });
const decimal = (def = ""): FieldSpec => ({ kind: "decimal", default: def });
const tod = (def = ""): FieldSpec => ({ kind: "tod", default: def });
const list = (def = ""): FieldSpec => ({ kind: "list", default: def });
const date = (def = ""): FieldSpec => ({ kind: "date", default: def });
const int = (def = ""): FieldSpec => ({ kind: "int", default: def });

const UNIT = oneOf(["km", "mi"]);
const DISTANCE_IDS = [...RACE_DISTANCES.map((d) => d.id), "custom"] as const;
const distance = (def: string) => oneOf(DISTANCE_IDS, def);

/** Pola każdego kalkulatora (nazwy = pola stanu w komponentach). Kolejność = kolejność w adresie. */
export const CALC_STATE_SPECS: Record<CalcStateId, Record<string, FieldSpec>> = {
  pace: {
    unit: UNIT,
    solveFor: oneOf(["pace", "time", "distance"]),
    distance: distance("10k"),
    distanceCustom: decimal(),
    time: clock(),
    pace: clock(),
    step: oneOf(["1", "5"]),
    negative: oneOf(["0", "2", "4"]),
  },
  predict: { unit: UNIT, distance: distance("10k"), distanceCustom: decimal(), time: clock(), distance2: distance("5k"), distance2Custom: decimal(), time2: clock() },
  marathon: { unit: UNIT, distance: distance("10k"), distanceCustom: decimal(), time: clock() },
  trainingPaces: {
    unit: UNIT,
    source: oneOf(["race", "test30"]),
    distance: distance("10k"),
    distanceCustom: decimal(),
    time: clock(),
    testKm: decimal(),
    beginner: { kind: "bool", default: "0" },
  },
  hrZones: {
    mode: oneOf(["hrmax", "age", "karvonen", "lthr", "lab"]),
    hrmax: int(),
    age: int(),
    rest: int(),
    lthr: int(),
    lt1: int(),
    lt2: int(),
  },
  pbGap: { unit: UNIT, distance: distance("10k"), distanceCustom: decimal(), current: clock(), target: clock() },
  cooper: { distance: decimal() },
  runKcal: { weight: decimal(), distance: decimal() },
  course: { distance: distance("10k"), distanceCustom: decimal(), time: clock(), gain: decimal(), loss: decimal() },
  carbo: { weight: decimal(), time: clock() },
  taper: { peak: decimal(), weeks: oneOf(["3", "2", "1"]) },
  // domyślny rok zostaje stały (2027), żeby stare linki bez roku nie zmieniały znaczenia
  annualGoal: { year: oneOf(Array.from({ length: 21 }, (_, i) => String(2020 + i)), "2027"), goal: decimal(), runs: int(), done: decimal(), team: int() },
  // miesiąc 1–12: rok wybiera kalkulator (najbliższe wystąpienie), więc stary link się nie „przeterminuje”
  monthChallenge: { goal: decimal(), month: oneOf(Array.from({ length: 12 }, (_, i) => String(i + 1)), "1"), runs: oneOf(["1", "2", "3", "4", "5", "6", "7"], "4") },
  midRace: { distance: distance("hm"), distanceCustom: decimal(), goal: clock(), atKm: decimal(), elapsed: clock() },
  handicap: { mode: oneOf(["start", "meeting"]), paceA: clock(), paceB: clock(), km: decimal() },
  personalExponent: { distanceA: distance("5k"), distanceACustom: decimal(), timeA: clock(), distanceB: distance("hm"), distanceBCustom: decimal(), timeB: clock() },
  spectator: { distance: distance("hm"), distanceCustom: decimal(), time: clock(), start: tod(), points: list() },
  resultCompare: { distance: distance("10k"), distanceCustom: decimal(), timeA: clock(), timeB: clock() },
  // godzina startu jako dwa pola (h, min): wartości sprawdza kalkulator (parseTimeOfDay)
  raceMorning: { startH: int(), startM: int(), travel: int(), prep: int("60"), venue: int("45"), warmup: int("15") },
  // data startu „RRRR-MM-DD”: kalkulator parsuje ją z formularza (parseRaceDate) i zapisuje w linku w tej postaci
  raceWeek: { date: date() },
  // domyślne = przykład narzędzia (10 km, 50:00, 2 %): link z przykładem to sam adres strony
  negativeSplit: { distance: oneOf(["5k", "10k", "hm", "marathon"], "10k"), goal: clock("50:00"), percent: oneOf(["0", "1", "2", "3"], "2") },
  gels: { distance: distance("hm"), distanceCustom: decimal(), time: clock(), perHour: decimal("60"), gelCarbs: decimal("22") },
};

export type CalcState = Record<string, string>;

/** Najdłuższa wartość pola i cały zapis (więcej = odrzucone). */
export const CALC_STATE_MAX_VALUE = 16;
/** Najdłuższa lista wartości (np. punkty kibica na trasie). */
export const CALC_STATE_MAX_LIST = 60;
export const CALC_STATE_MAX_INPUT = 600;

function isValid(spec: FieldSpec, value: string): boolean {
  if (value === "") return spec.kind !== "oneOf" && spec.kind !== "bool";
  if (value.length > (spec.kind === "list" ? CALC_STATE_MAX_LIST : CALC_STATE_MAX_VALUE)) return false;
  switch (spec.kind) {
    case "oneOf":
      return spec.values.includes(value);
    case "bool":
      return value === "0" || value === "1";
    case "clock":
      return parseClock(value) !== null;
    case "decimal":
      return parseDecimal(value) !== null;
    case "int":
      return /^\d{1,3}$/.test(value);
    case "tod":
      return parseTimeOfDay(value) !== null;
    case "date":
      return isIsoDate(value);
    case "list":
      return value.split(/[\s;]+/).every((p) => p === "" || parseDecimal(p) !== null);
  }
}

/** Domyślny stan kalkulatora (to samo, co pokazuje pusty formularz). */
export function defaultCalcState(id: CalcStateId): CalcState {
  return Object.fromEntries(Object.entries(CALC_STATE_SPECS[id]).map(([name, spec]) => [name, spec.default]));
}

/**
 * Zapis stanu do `a=b&c=d` (bez „?”). Pomija pola równe domyślnym, niepoprawne i nieznane;
 * pusty stan → pusty tekst. `decodeCalcState(id, encodeCalcState(id, s))` zwraca `s` uzupełnione domyślnymi.
 */
export function encodeCalcState(id: CalcStateId, state: Readonly<Record<string, string | undefined>>): string {
  const params = new URLSearchParams();
  for (const [name, spec] of Object.entries(CALC_STATE_SPECS[id])) {
    const value = state[name]?.trim();
    if (value === undefined || value === spec.default || !isValid(spec, value)) continue;
    params.set(name, value);
  }
  return params.toString();
}

/**
 * Odczyt stanu z adresu (tekst `?a=b`, `URLSearchParams` albo obiekt). Każde złe, obce lub zbyt długie
 * pole dostaje wartość domyślną; `fromLink` = ile pól faktycznie przyjęto (0 → zwykłe wejście na stronę).
 */
export function decodeCalcState(
  id: CalcStateId,
  input: string | URLSearchParams | Readonly<Record<string, string | string[] | undefined>> | null | undefined,
): { state: CalcState; accepted: number } {
  const state = defaultCalcState(id);
  if (input == null) return { state, accepted: 0 };
  let get: (name: string) => string | undefined;
  if (typeof input === "string") {
    if (input.length > CALC_STATE_MAX_INPUT) return { state, accepted: 0 };
    const params = new URLSearchParams(input);
    get = (n) => params.get(n) ?? undefined;
  } else if (input instanceof URLSearchParams) {
    if (input.toString().length > CALC_STATE_MAX_INPUT) return { state, accepted: 0 };
    get = (n) => input.get(n) ?? undefined;
  } else {
    get = (n) => {
      const v = input[n];
      return Array.isArray(v) ? v[0] : v;
    };
  }
  let accepted = 0;
  for (const [name, spec] of Object.entries(CALC_STATE_SPECS[id])) {
    const raw = get(name)?.trim();
    if (raw === undefined || raw === "" || !isValid(spec, raw)) continue;
    state[name] = raw;
    accepted += 1;
  }
  return { state, accepted };
}
