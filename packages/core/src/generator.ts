// Generator bloku treningowego pod start A. Fazy liczone wstecz od daty startu
// (T taper → S blok specyficzny → B+ → B), objętość z poziomu i km wyjściowych (+≤8%/tydz.,
// co 4. tydzień −20% zaplanowany z góry), jednostki z katalogu wg fazy, poziomu i rotacji.
// Każda sesja mieści się w limitach z rules.ts; wynik sprawdza validateBlock (oczekiwane: brak naruszeń).
// Daty "YYYY-MM-DD" (calendar.ts). Tempa nie są tu zapisywane — liczy je profil (unitPaces).

import { addDays, daysBetween, isoWeekday, nextMonday, startOfWeek } from "./calendar";
import { type Level, type Phase, getUnit, isRotatedUnit } from "./catalog";
import { type PaceZone, zonePace } from "./paces";
import {
  INTENSE_ZONES,
  type PlannedSession,
  SESSION_LIMITS,
  type Violation,
  type WeekKind,
  type WeekPlan,
  WEEK_RULES,
  scaleReps,
  validateBlock,
} from "./rules";
import { round1 } from "./round";
import { pluralPl } from "./text";

export type RaceKind = "5k" | "10k" | "hm" | "marathon";

/** Rodzaj startu z dystansu (km). */
export function raceKind(distanceKm: number): RaceKind {
  if (distanceKm <= 7.5) return "5k";
  if (distanceKm <= 15) return "10k";
  if (distanceKm <= 30) return "hm";
  return "marathon";
}

// --- rozpiska jednostek ---------------------------------------------------------

interface WorkSpec {
  /** strefa odcinków; null = podbieg na wysiłek (bez tempa) */
  zone: PaceZone | null;
  /** liczba powtórzeń dla poziomu C (A ×0,5, B ×0,75) */
  reps: number;
  /** długość odcinka (km) albo czas odcinka (min) */
  km?: number;
  min?: number;
  /** przerwa w truchcie między odcinkami (km); przerwa w miejscu = 0 */
  jogKm?: number;
  text: (reps: number) => string;
}

/** Rozpiski akcentów używanych przez generator (kody jak w katalogu). */
export const WORK_SPECS: Readonly<Record<string, WorkSpec>> = {
  P1: { zone: "Q", reps: 5, min: 5, text: (n) => `${n * 5} min ciągiem` },
  P2: { zone: "Q", reps: 2, min: 15, jogKm: 0.6, text: (n) => `${n}×15 min` },
  P3: { zone: "Q", reps: 8, km: 1, jogKm: 0.25, text: (n) => `${n}×1 km` },
  P4: { zone: "Q", reps: 5, km: 2, jogKm: 0.3, text: (n) => `${n}×2 km` },
  P5: { zone: "Q", reps: 6, km: 1.5, jogKm: 0.3, text: (n) => `${n}×1,5 km` },
  P6: { zone: "Q", reps: 4, km: 2, jogKm: 0.3, text: (n) => `${n}×2 km` },
  P7: { zone: "Q", reps: 3, km: 3, jogKm: 0.5, text: (n) => `${n}×3 km` },
  V1: { zone: "I", reps: 5, km: 1, jogKm: 0.4, text: (n) => `${n}×1000 m` },
  V2: { zone: "I", reps: 6, km: 0.8, jogKm: 0.4, text: (n) => `${n}×800 m` },
  V3: { zone: "I", reps: 6, min: 3, jogKm: 0.4, text: (n) => `${n}×3 min` },
  V4: { zone: "T5K", reps: 4, min: 5, jogKm: 0.5, text: (n) => `${n}×5 min` },
  V5: { zone: "I", reps: 4, km: 1.2, jogKm: 0.5, text: (n) => `${n}×1200 m` },
  K1: { zone: "R", reps: 6, km: 0.1, text: (n) => `${n}×100 m swobodnie` },
  K3: { zone: "R", reps: 11, km: 0.2, jogKm: 0.2, text: (n) => `${n}×200 m` },
  K4: { zone: "R", reps: 20, km: 0.2, jogKm: 0.2, text: (n) => `${n}×200 m` },
  K5: { zone: "I", reps: 11, km: 0.4, jogKm: 0.2, text: (n) => `${n}×400 m` },
  K6: { zone: "T10K", reps: 20, km: 0.4, jogKm: 0.2, text: (n) => `${n}×400 m` },
  K7: { zone: "T10K", reps: 20, km: 0.4, jogKm: 0.1, text: (n) => `${n}×400 m` },
  K9: { zone: "I", reps: 12, min: 1, jogKm: 0.2, text: (n) => `${n}×1 min` },
  K10: { zone: "R", reps: 4, km: 0.1, text: (n) => `${n}×100 m przyspieszenia` },
  E5: { zone: "R", reps: 6, km: 0.1, text: (n) => `${n}×100 m rytmy` },
  S1: { zone: "T10K", reps: 10, km: 1, text: (n) => `${n}×1 km` },
  S2: { zone: "T10K", reps: 6, km: 1.5, text: (n) => `${n}×1,5 km` },
  S3: { zone: "T10K", reps: 5, km: 2, text: (n) => `${n}×2 km` },
  S4: { zone: "T10K", reps: 3, km: 3, text: (n) => `${n}×3 km` },
  S5: { zone: "T10K", reps: 4, km: 2, text: (n) => `${n}×2 km` },
  S6: { zone: "THM", reps: 5, km: 3, text: (n) => `${n}×3 km` },
  S7: { zone: "THM", reps: 4, km: 4, text: (n) => `${n}×4 km` },
  S8: { zone: "THM", reps: 3, km: 5, text: (n) => `${n}×5 km` },
  S9: { zone: "THM", reps: 2, km: 6, text: (n) => `${n}×6 km` },
  S10: { zone: "T5K", reps: 5, km: 1, text: (n) => `${n}×1 km` },
  G2: { zone: null, reps: 10, km: 0.2, jogKm: 0.2, text: (n) => `${n}×200 m podbieg` },
};

/** Wstawki intensywności w długich biegach (km w strefie). */
export const LONG_INSERTS: Readonly<Record<string, { zone: PaceZone; km: number; text: (km: number, total: number) => string }>> = {
  D3: { zone: "Q", km: 5, text: (x, t) => `${t} km, ostatnie ${x} km narastająco do progu` },
  D4: { zone: "Q", km: 3, text: (x, t) => `${t} km, ostatnie ${x} km w tempie progowym` },
  D5: { zone: "THM", km: 8, text: (x, t) => `${t} km, w tym ${x} km w tempie półmaratonu` },
  D6: { zone: "THM", km: 10, text: (x, t) => `${t} km, w tym ${x} km w tempie półmaratonu` },
  D7: { zone: "THM", km: 12, text: (x, t) => `${t} km, w tym ${x} km w tempie półmaratonu` },
  D8: { zone: "THM", km: 6, text: (x, t) => `${t} km, w tym ${x}×(1 km szybciej / 1 km luźno)` },
};

/** Dobór akcentów wg fazy (instrukcja trenera, sekcja „Planowanie tygodnia”), przecięty z fazami katalogu. */
const PHASE_UNITS: Record<"B" | "B+", { a1: string[]; a2: string[]; long: string[] }> = {
  B: { a1: ["P1", "P2", "P3", "P4"], a2: ["K3", "K5", "G2", "K4"], long: ["D1", "D2", "D9"] },
  "B+": { a1: ["P5", "P6", "P7"], a2: ["V1", "V2", "V3", "V4", "V5"], long: ["D3", "D4", "D8"] },
};

const SPECIFIC_UNITS: Record<RaceKind, { a1: string[]; a2: string[]; long: string[] }> = {
  "5k": { a1: ["K5", "S10"], a2: ["K3", "K9"], long: ["D1"] },
  // S w kolejności wydłużania odcinków (1 → 1,5 → 2 → 3 km).
  "10k": { a1: ["S1", "S2", "S5", "S3", "S4"], a2: ["K7", "K9"], long: ["D1", "D3", "D8"] },
  hm: { a1: ["S6", "S7", "S8", "S9"], a2: ["K9", "P6", "P7"], long: ["D5", "D6", "D7", "D8"] },
  marathon: { a1: ["S6", "S7", "S8", "S9"], a2: ["K9", "P6", "P7"], long: ["D5", "D6", "D7", "D8"] },
};

/** Akcent w tygodniu startu: krótko w tempie startowym. */
const TAPER_UNIT: Record<RaceKind, { code: string; reps: number }> = {
  "5k": { code: "S10", reps: 3 },
  "10k": { code: "S1", reps: 4 },
  hm: { code: "S6", reps: 2 },
  marathon: { code: "S6", reps: 2 },
};

/** Zapasowe akcenty (gdy kandydaci fazy nie pasują do poziomu, rotacji lub limitów). */
const FALLBACK_A1 = ["P6", "P7", "P2", "P1", "P3"];
const FALLBACK_A2 = ["K9", "K3", "G2"];
const RECOVERY_A1 = ["P1", "P2", "P3"];

export const LEVEL_PEAK_KM: Record<Level, number> = { A: 40, B: 60, C: 75 };
const LEVEL_LONG_CAP: Record<Level, number> = { A: 14, B: 22, C: 26 };
const RACE_LONG_CAP: Record<RaceKind, number> = { "5k": 16, "10k": 18, hm: 24, marathon: 32 };
const TAPER_WEEKS: Record<RaceKind, number> = { "5k": 1, "10k": 1, hm: 2, marathon: 3 };
const MAX_SPECIFIC_WEEKS: Record<RaceKind, number> = { "5k": 5, "10k": 5, hm: 6, marathon: 6 };

/** Bezpieczne tempo wzrostu (reguła: maks. +10%). */
export const WEEKLY_GROWTH = 1.08;
/** Udział długiego biegu w tygodniu (reguła: maks. 30%). */
const LONG_SHARE = 0.28;
/** Budżet intensywności tygodnia (reguła 80/20: maks. 20%). */
const INTENSITY_BUDGET = 0.18;
const MIN_EASY_KM = 3;
/** Najmniejsza objętość, od której generator planuje akcenty (poniżej: same spokojne biegi). */
export const MIN_BASE_KM = 15;
const MIN_REPS = 2;

// --- typy wyniku ----------------------------------------------------------------

export interface BlockRace {
  date: string;
  distanceKm: number;
  name: string;
  priority: "A" | "B" | "C";
  id?: string;
}

export interface BlockInput {
  /** start A, pod który budujemy blok */
  race: BlockRace;
  /** dzień generowania (dziś); blok zaczyna się w najbliższy poniedziałek */
  today: string;
  level: Level;
  /** obecne km tygodniowo */
  baseWeeklyKm: number;
  /** dni biegowe w tygodniu (domyślnie 5) */
  daysPerWeek?: 4 | 5 | 6;
  /** T10K z profilu (s/km) — do przeliczenia odcinków na czas; domyślnie 5:00/km */
  t10k?: number;
  /** inne starty (B/C) w okresie bloku — zastępują akcent tygodnia */
  otherRaces?: BlockRace[];
  /**
   * „Spokojniejszy plan” (#1211): mniej mocnych dni (jeden akcent w tygodniu zamiast dwóch) i niższy szczyt
   * (×0,85 objętości i długiego biegu). To wybór parametru, nie ocena zdrowia ani wieku.
   */
  calmer?: boolean;
}

/** Mnożnik szczytu objętości i długiego biegu w trybie „spokojniejszy plan”. */
export const CALMER_FACTOR = 0.85;

export interface GeneratedDay {
  date: string;
  week: number;
  phase: Phase;
  kind: "run" | "race";
  /** kod jednostki z katalogu */
  unit?: string;
  /** krótka rozpiska, np. "4×2 km" albo nazwa startu */
  title: string;
  /** opis: rozgrzewka, przerwy, uwagi */
  description: string;
  distanceKm: number;
  /** km pracy w strefach (bez rozgrzewki i truchtu) */
  workKm: Partial<Record<PaceZone, number>>;
  quality: boolean;
  long: boolean;
  raceId?: string;
}

export interface GeneratedWeek {
  index: number;
  monday: string;
  phase: Phase;
  kind: WeekKind;
  volumeKm: number;
}

export interface GeneratedBlock {
  start: string;
  raceDate: string;
  /** ostatni dzień bloku (niedziela ostatniego tygodnia albo dzień startu w pon./wt. po nim) — koniec zakresu do zastąpienia */
  end: string;
  weeks: GeneratedWeek[];
  days: GeneratedDay[];
  violations: Violation[];
}

// --- pomocnicze -------------------------------------------------------------------

const ceilKm = (x: number) => Math.ceil(x - 1e-9);

function sessionCap(zone: PaceZone, weekKm: number): number {
  let cap = Number.POSITIVE_INFINITY;
  for (const limit of SESSION_LIMITS) {
    if (limit.zones.includes(zone)) cap = Math.min(cap, weekKm * limit.maxShare, limit.maxKm ?? Number.POSITIVE_INFINITY);
  }
  return cap;
}

const isIntense = (zone: PaceZone | null): zone is PaceZone => zone !== null && INTENSE_ZONES.includes(zone);

function repKm(spec: WorkSpec, t10k: number): number {
  if (spec.km !== undefined) return spec.km;
  const pace = zonePace(t10k, spec.zone ?? "Q");
  return ((spec.min ?? 0) * 60) / ((pace.fast + pace.slow) / 2);
}

interface Built {
  unit: string;
  reps: number;
  workKm: number;
  zone: PaceZone | null;
  distanceKm: number;
  title: string;
  description: string;
}

/** Akcent o liczbie powtórzeń dopasowanej do poziomu, limitu sesji i budżetu intensywności. */
function buildQuality(
  code: string,
  ctx: { level: Level; weekKm: number; budget: number; t10k: number; maxReps?: number; minReps?: number },
): Built | null {
  const spec = WORK_SPECS[code];
  const unit = getUnit(code);
  if (!spec || !unit) return null;
  const rk = repKm(spec, ctx.t10k);
  let reps = Math.min(scaleReps(spec.reps, ctx.level), ctx.maxReps ?? Number.POSITIVE_INFINITY);
  if (isIntense(spec.zone)) {
    const cap = Math.min(sessionCap(spec.zone, ctx.weekKm), ctx.budget);
    reps = Math.min(reps, Math.floor(cap / rk + 1e-9));
    // km pracy zapisujemy z dokładnością 0,1 — po zaokrągleniu też muszą się zmieścić
    while (reps > 0 && round1(reps * rk) > cap) reps -= 1;
  }
  if (reps < (ctx.minReps ?? MIN_REPS)) return null;
  const work = reps * rk;
  const jog = (spec.jogKm ?? 0) * (reps - 1);
  const warm = ctx.level === "A" ? 1.5 : 2;
  const recovery = unit.recovery ? `, przerwa ${unit.recovery}` : "";
  return {
    unit: code,
    reps,
    workKm: round1(work),
    zone: spec.zone,
    distanceKm: ceilKm(warm * 2 + work + jog),
    title: spec.text(reps),
    description: `Rozgrzewka ${String(warm).replace(".", ",")} km, ${spec.text(reps)}${recovery}, schłodzenie ${String(warm).replace(".", ",")} km. ${unit.description}`,
  };
}

function easyDay(date: string, week: number, phase: Phase, km: number, code = "E1"): GeneratedDay {
  return {
    date,
    week,
    phase,
    kind: "run",
    unit: code,
    title: code === "E4" ? `${km} km trucht` : `${km} km easy`,
    description: getUnit(code)?.description ?? "",
    distanceKm: km,
    workKm: {},
    quality: false,
    long: false,
  };
}

function qualityDay(date: string, week: number, phase: Phase, b: Built): GeneratedDay {
  const u = getUnit(b.unit)!;
  return {
    date,
    week,
    phase,
    kind: "run",
    unit: b.unit,
    title: b.title,
    description: b.description,
    distanceKm: b.distanceKm,
    workKm: b.zone && b.workKm > 0 ? { [b.zone]: b.workKm } : {},
    quality: u.quality,
    long: false,
  };
}

function stridesDay(
  date: string,
  week: number,
  phase: Phase,
  km: number,
  code: "E5" | "K10" | "K1",
  reps = code === "K10" ? 4 : 6,
): GeneratedDay {
  const spec = WORK_SPECS[code]!;
  const strides = `${km} km easy + ${spec.text(reps)}`;
  return {
    date,
    week,
    phase,
    kind: "run",
    unit: code,
    title: strides,
    description: getUnit(code)?.description ?? "",
    distanceKm: km,
    workKm: { R: round1(reps * (spec.km ?? 0.1)) },
    quality: false,
    long: false,
  };
}

const retitle = (day: GeneratedDay, km: number) => {
  day.distanceKm = km;
  day.title = day.title.replace(/^\d+ km/, `${km} km`);
};

const isPlainEasy = (d: GeneratedDay) => d.kind === "run" && !d.quality && !d.long && getUnit(d.unit ?? "")?.category === "E";

/** Przycina tydzień do maxKm: najpierw dni easy (do 3 km), potem całe dni easy, potem długi; pilnuje 30% na długi. */
function trimWeek(list: GeneratedDay[], maxKm: number, minKm: number): void {
  const total = () => list.reduce((s, d) => s + d.distanceKm, 0);
  let excess = total() - maxKm;
  for (const d of [...list].filter(isPlainEasy).sort((a, b) => b.distanceKm - a.distanceKm)) {
    if (excess <= 0) break;
    const cut = Math.min(excess, d.distanceKm - MIN_EASY_KM);
    if (cut > 0) {
      retitle(d, d.distanceKm - cut);
      excess -= cut;
    }
  }
  while (excess > 0) {
    // cały dzień easy usuwamy tylko, gdy tydzień nie spadnie poniżej minKm (od niego liczono limity sesji)
    const i = list.findIndex(
      (d) => isPlainEasy(d) && Object.keys(d.workKm).length === 0 && total() - d.distanceKm >= Math.min(minKm, maxKm),
    );
    if (i < 0) break;
    excess -= list[i]!.distanceKm;
    list.splice(i, 1);
  }
  const long = list.find((d) => d.long);
  if (long && excess > 0) {
    const insert = Object.values(long.workKm).reduce((s, x) => s + (x ?? 0), 0);
    const km = Math.max(MIN_EASY_KM, insert + 2, long.distanceKm - excess);
    excess -= long.distanceKm - km;
    retitle(long, km);
  }
  // Ostatecznie: bez drugiego akcentu (bardzo mała objętość).
  const accents = list.filter((d) => d.kind === "run" && !d.long && getUnit(d.unit ?? "")?.category !== "E");
  if (excess > 0 && accents.length > 1) list.splice(list.indexOf(accents.at(-1)!), 1);
  // Limity sesji liczono od minKm — po usunięciu całego dnia oddajemy brakujące km pozostałym dniom easy.
  const missing = Math.min(minKm, maxKm) - total();
  const easy = list.filter((d) => d.kind === "run" && !d.long && getUnit(d.unit ?? "")?.category === "E");
  if (missing > 0 && easy.length > 0) {
    const d = easy.reduce((a, b) => (b.distanceKm < a.distanceKm ? b : a));
    retitle(d, d.distanceKm + missing);
  }
  if (!long) return;
  for (
    let guard = 0;
    guard < 20 && long.distanceKm > MIN_EASY_KM && long.distanceKm > Math.floor(total() * WEEK_RULES.maxLongShare + 1e-9);
    guard++
  ) {
    retitle(long, long.distanceKm - 1);
  }
}

function raceDay(race: BlockRace, week: number, phase: Phase): GeneratedDay {
  return {
    date: race.date,
    week,
    phase,
    kind: "race",
    title: race.name,
    description: `Start ${race.priority}: ${String(round1(race.distanceKm)).replace(".", ",")} km.`,
    distanceKm: round1(race.distanceKm),
    workKm: {},
    quality: false,
    long: false,
    ...(race.id ? { raceId: race.id } : {}),
  };
}

function pick<T>(
  candidates: string[],
  ctx: { level: Level; phase: Phase | null; avoid: Set<string>; pointer: number },
  build: (code: string) => T | null,
): T | null {
  const n = candidates.length;
  for (let i = 0; i < n; i++) {
    const code = candidates[(ctx.pointer + i) % n]!;
    const u = getUnit(code);
    if (!u || !u.levels.includes(ctx.level)) continue;
    if (ctx.phase !== null && !u.phases.includes(ctx.phase)) continue;
    if (ctx.avoid.has(code)) continue;
    const built = build(code);
    if (built) return built;
  }
  return null;
}

/** Rozkład tygodnia (dzień tygodnia ISO). */
function weekLayout(days: 4 | 5 | 6) {
  return {
    a1: 1,
    a2: 4,
    strides: 6,
    long: 7,
    easy: days === 6 ? [2, 3] : days === 5 ? [3] : [],
  };
}

// --- fazy ---------------------------------------------------------------------------

/** Fazy kolejnych tygodni (od pierwszego do tygodnia startu). */
export function blockPhases(weeks: number, kind: RaceKind): Phase[] {
  if (weeks <= 0) return [];
  const taper = Math.min(weeks, TAPER_WEEKS[kind]);
  const available = weeks - taper;
  const specific = Math.min(MAX_SPECIFIC_WEEKS[kind], Math.ceil(available * 0.45));
  const buildPlus = Math.min(4, Math.ceil((available - specific) * 0.5));
  const base = available - specific - buildPlus;
  return [
    ...Array<Phase>(base).fill("B"),
    ...Array<Phase>(buildPlus).fill("B+"),
    ...Array<Phase>(specific).fill("S"),
    ...Array<Phase>(taper).fill("T"),
  ];
}

// --- generator ----------------------------------------------------------------------

/** Monday of the last training week: for a Monday/Tuesday start it is the week before, otherwise the start's own week. */
export function raceWeekMonday(raceDate: string): string {
  return isoWeekday(raceDate) <= 2 ? addDays(startOfWeek(raceDate), -7) : startOfWeek(raceDate);
}

export function generateBlock(input: BlockInput): GeneratedBlock {
  const { race, level } = input;
  const kind = raceKind(race.distanceKm);
  const t10k = input.t10k && input.t10k > 0 ? input.t10k : 300;
  const layout = weekLayout(input.daysPerWeek ?? 5);
  const start = nextMonday(input.today);
  // Start w poniedziałek albo wtorek: tydzień startu to tydzień PRZED nim, przedłużony do dnia startu —
  // inaczej taper i rozruch wypadałyby po starcie, a dzień przed startem byłby długim wybieganiem.
  const raceMonday = raceWeekMonday(race.date);
  const weekCount = raceMonday < start ? 0 : Math.floor(daysBetween(start, raceMonday) / 7) + 1;
  const phases = blockPhases(weekCount, kind);
  const base = Math.max(MIN_BASE_KM, input.baseWeeklyKm);
  const calmer = input.calmer === true;
  const peak = Math.max(base, calmer ? Math.round(LEVEL_PEAK_KM[level] * CALMER_FACTOR) : LEVEL_PEAK_KM[level]);
  const longCapRaw = Math.min(LEVEL_LONG_CAP[level], RACE_LONG_CAP[kind]);
  const longCap = calmer ? Math.max(MIN_EASY_KM, Math.floor(longCapRaw * CALMER_FACTOR)) : longCapRaw;
  const others = (input.otherRaces ?? []).filter((r) => r.date >= start && r.date < race.date);

  const days: GeneratedDay[] = [];
  const weeks: GeneratedWeek[] = [];
  let lastBuild: number | null = null;
  let buildInRow = 0;
  let specificCount = 0;
  let prevRotated = new Set<string>();
  const pointers = { a1: 0, a2: 0, long: 0 };
  let phasePrev: Phase | null = null;

  phases.forEach((phase, i) => {
    const index = i + 1;
    const monday = addDays(start, i * 7);
    const sunday = addDays(monday, 6);
    const dateOf = (weekday: number) => addDays(monday, weekday - 1);
    if (phase !== phasePrev) {
      pointers.a1 = 0;
      pointers.a2 = 0;
      pointers.long = 0;
      phasePrev = phase;
    }
    const weekEnd = i === phases.length - 1 && race.date > sunday ? race.date : sunday;
    const isRaceWeek = race.date >= monday && race.date <= weekEnd;
    const otherRace = others.find((r) => r.date >= monday && r.date <= sunday);
    const weekDays: GeneratedDay[] = [];
    let weekKind: WeekKind;
    let weekPhase: Phase = phase;

    if (isRaceWeek) {
      weekKind = "race";
      const ref = lastBuild ?? base;
      const e1 = Math.max(4, Math.round(ref * 0.12));
      const e4 = Math.max(4, Math.min(6, Math.round(ref * 0.08)));
      let akcentDate: string | null = null;
      for (let k = 0; k <= daysBetween(monday, weekEnd); k++) {
        const date = addDays(monday, k);
        const offset = daysBetween(race.date, date);
        if (offset === 0) weekDays.push(raceDay(race, index, phase));
        else if (offset === -1) weekDays.push(stridesDay(date, index, phase, e4, "K10"));
        else if (offset === -3 || offset >= 2) weekDays.push(easyDay(date, index, phase, e4, "E4"));
        else if (offset === -4) akcentDate = date;
        else if (offset === -6) weekDays.push(easyDay(date, index, phase, e1));
      }
      if (akcentDate) {
        // Limity liczone od dolnej granicy km tygodnia (reszta tygodnia + rozgrzewka i schłodzenie akcentu).
        const t = TAPER_UNIT[kind];
        // Tylko dni z tygodnia kalendarzowego: start w pon./wt. leży już w następnym tygodniu widoku planu.
        const weekKm = weekDays.filter((d) => d.date <= sunday).reduce((sum, d) => sum + d.distanceKm, 0) + (level === "A" ? 3 : 4);
        const ctx = { level, weekKm, budget: weekKm * INTENSITY_BUDGET - 0.4, t10k, maxReps: t.reps, minReps: 1 };
        const built = pick(
          [t.code, ...SPECIFIC_UNITS[kind].a1.filter((c) => c !== t.code && c.startsWith("S")), "P3", "P1"],
          { level, phase: null, avoid: prevRotated, pointer: 0 },
          (c) => (getUnit(c)?.category === "S" && specificCount >= WEEK_RULES.maxSpecificPerBlock ? null : buildQuality(c, ctx)),
        );
        if (built && getUnit(built.unit)?.category === "S") specificCount += 1;
        weekDays.push(built ? qualityDay(akcentDate, index, phase, built) : easyDay(akcentDate, index, phase, e1));
        weekDays.sort((x, y) => x.date.localeCompare(y.date));
      }
    } else {
      const recovery = phase !== "T" && !otherRace && buildInRow >= WEEK_RULES.maxBuildWeeksInRow;
      if (otherRace) weekKind = "race";
      else if (phase === "T") weekKind = "taper";
      else weekKind = recovery ? "recovery" : "build";
      if (recovery) weekPhase = "R";

      let target: number;
      if (weekKind === "recovery") target = Math.floor((lastBuild ?? base) * WEEK_RULES.recoveryVolumeFactor);
      else if (weekKind === "taper") target = Math.floor((lastBuild ?? base) * 0.75);
      else if (weekKind === "race") target = Math.floor(lastBuild ?? base);
      else if (lastBuild === null) target = Math.min(base, Math.max(peak, base));
      else target = Math.min(peak, Math.max(lastBuild, Math.floor(lastBuild * WEEKLY_GROWTH)));
      target = Math.max(target, Math.floor(MIN_BASE_KM * WEEK_RULES.recoveryVolumeFactor));

      let budget = target * INTENSITY_BUDGET;
      const avoid = new Set(prevRotated);
      // Tydzień startu i taper mają zarezerwowane sesje tempa specyficznego.
      const reserved = phase === "T" ? phases.length - i - 1 : Math.min(TAPER_WEEKS[kind], phases.length - i - 1);
      const specificAllowed = () => specificCount < WEEK_RULES.maxSpecificPerBlock - reserved;
      const lists =
        phase === "S" ? SPECIFIC_UNITS[kind] : phase === "B" || phase === "B+" ? PHASE_UNITS[phase] : null;

      // Akcent 1
      const qctx = (extra: Partial<{ maxReps: number }> = {}) => ({ level, weekKm: target, budget, t10k, ...extra });
      const buildA1 = (code: string) => {
        if (getUnit(code)?.category === "S" && !specificAllowed()) return null;
        return buildQuality(code, qctx());
      };
      let a1: Built | null = null;
      if (weekKind === "recovery") {
        a1 = pick(RECOVERY_A1, { level, phase: null, avoid, pointer: 0 }, (c) => buildQuality(c, qctx({ maxReps: 4 })));
      } else if (weekKind === "taper") {
        const t = TAPER_UNIT[kind];
        a1 =
          pick([t.code], { level, phase: null, avoid, pointer: 0 }, (c) =>
            specificAllowed() ? buildQuality(c, qctx({ maxReps: t.reps + 1 })) : null,
          ) ?? pick(FALLBACK_A1, { level, phase: null, avoid, pointer: 0 }, buildA1);
      } else if (lists) {
        a1 =
          pick(lists.a1, { level, phase, avoid, pointer: pointers.a1 }, buildA1) ??
          pick(FALLBACK_A1, { level, phase: null, avoid, pointer: 0 }, buildA1);
        pointers.a1 += 1;
      }
      if (a1 && isIntense(a1.zone)) budget -= a1.workKm;
      if (a1 && getUnit(a1.unit)?.category === "S") specificCount += 1;
      if (a1) avoid.add(a1.unit);

      // Akcent 2 (nie w tygodniu regeneracyjnym, taperze ani z innym startem)
      let a2: Built | null = null;
      if (weekKind === "build" && lists && !calmer) {
        const buildA2 = (code: string) => {
          const u = getUnit(code);
          if (u?.category === "S" && !specificAllowed()) return null;
          // VO₂max i tempo specyficzne nie w jednym tygodniu
          if (u?.category === "V" && a1 && getUnit(a1.unit)?.category === "S") return null;
          if (u?.category === "S" && a1 && getUnit(a1.unit)?.category === "V") return null;
          return buildQuality(code, qctx());
        };
        a2 =
          pick(lists.a2, { level, phase, avoid, pointer: pointers.a2 }, buildA2) ??
          pick(FALLBACK_A2, { level, phase: null, avoid, pointer: 0 }, buildA2);
        pointers.a2 += 1;
      }
      if (a2 && isIntense(a2.zone)) budget -= a2.workKm;
      if (a2) avoid.add(a2.unit);

      // Długi
      let longDay: GeneratedDay | null = null;
      const longDate = dateOf(layout.long);
      const raceOnLongDay = otherRace && (otherRace.date === longDate || otherRace.date === dateOf(layout.strides));
      if (!raceOnLongDay) {
        let longKm = Math.max(MIN_EASY_KM, Math.min(longCap, Math.floor(target * LONG_SHARE)));
        let longCode = "D1";
        let longTitle = `${longKm} km spokojnie`;
        let longWork: Partial<Record<PaceZone, number>> = {};
        if (weekKind === "build" && lists) {
          const chosen = pick(lists.long, { level, phase, avoid, pointer: pointers.long }, (code) => {
            const ins = LONG_INSERTS[code];
            // D2/D9 to długie wybiegania — przy krótkim długim zostaje D1
            if (!ins) return code === "D1" || longKm >= 16 ? { code, insert: 0 } : null;
            const cap = Math.min(sessionCap(ins.zone, target), budget, ins.km, longKm - 4);
            const x = Math.floor(cap + 1e-9);
            return x >= 2 ? { code, insert: x } : null;
          });
          pointers.long += 1;
          if (chosen) {
            longCode = chosen.code;
            const ins = LONG_INSERTS[chosen.code];
            if (ins && chosen.insert > 0) {
              longTitle = ins.text(chosen.insert, longKm);
              longWork = { [ins.zone]: chosen.insert };
              budget -= chosen.insert;
            }
          }
        }
        if (weekKind !== "build") longKm = Math.max(MIN_EASY_KM, Math.min(longKm, Math.floor(target * 0.25)));
        if (longCode === "D1") longTitle = `${longKm} km spokojnie`;
        const u = getUnit(longCode)!;
        longDay = {
          date: longDate,
          week: index,
          phase: weekPhase,
          kind: "run",
          unit: longCode,
          title: longTitle,
          description: u.description,
          distanceKm: longKm,
          workKm: longWork,
          quality: u.quality,
          long: true,
        };
        if (LONG_INSERTS[longCode]) avoid.add(longCode);
      }

      // Rytmy w sobotę (4–6×100 m), jeśli mieszczą się w limicie sesji i budżecie
      const stridesCode = weekKind === "taper" ? "K1" : "E5";
      const stridesReps = Math.min(6, Math.floor(Math.min(sessionCap("R", target), budget) / 0.1 + 1e-9));
      const withStrides = stridesReps >= 4;
      if (withStrides) budget -= stridesReps * 0.1;

      // Rozkład dni
      const placed = new Map<number, GeneratedDay | "easy" | "strides">();
      placed.set(layout.a1, a1 ? qualityDay(dateOf(layout.a1), index, weekPhase, a1) : "easy");
      if (a2) placed.set(layout.a2, qualityDay(dateOf(layout.a2), index, weekPhase, a2));
      else placed.set(layout.a2, "easy");
      if (longDay) placed.set(layout.long, longDay);
      placed.set(layout.strides, withStrides ? "strides" : "easy");
      for (const wd of layout.easy) placed.set(wd, "easy");

      // Inny start (B/C) zastępuje akcent 2; dzień przed startem bez akcentu.
      if (otherRace) {
        const raceWd = isoWeekday(otherRace.date);
        for (const [wd, v] of placed) {
          if (wd === raceWd) placed.delete(wd);
          else if (wd === raceWd - 1 && typeof v !== "string" && v.quality) placed.set(wd, "easy");
        }
        if (raceWd === 7 || raceWd === 6) placed.delete(layout.long);
        placed.set(raceWd, raceDay(otherRace, index, weekPhase));
        if (raceWd + 1 <= 7) placed.set(raceWd + 1, "easy");
      }

      const fixedKm = [...placed.values()].reduce((s, v) => s + (typeof v === "string" ? 0 : v.distanceKm), 0);
      let easySlots = [...placed.entries()].filter(([, v]) => typeof v === "string").map(([wd]) => wd);
      const rest = target - fixedKm;
      while (easySlots.length > 1 && rest < MIN_EASY_KM * easySlots.length) {
        // za mało km na wszystkie dni easy — usuwamy najwcześniejszy dzień easy (nie sobotę z rytmami)
        const drop = easySlots.find((wd) => placed.get(wd) === "easy") ?? easySlots[0]!;
        placed.delete(drop);
        easySlots = easySlots.filter((wd) => wd !== drop);
      }
      const n = easySlots.length;
      const each = n > 0 ? Math.max(MIN_EASY_KM, Math.floor(rest / n)) : 0;
      easySlots.sort((a, b) => a - b);
      easySlots.forEach((wd, k) => {
        const km = k === n - 1 ? Math.max(MIN_EASY_KM, rest - each * (n - 1)) : each;
        const date = dateOf(wd);
        const slot = placed.get(wd);
        const isRecoveryAfterRace = otherRace && wd === isoWeekday(otherRace.date) + 1;
        placed.set(
          wd,
          slot === "strides"
            ? stridesDay(date, index, weekPhase, km, stridesCode, stridesReps)
            : easyDay(date, index, weekPhase, km, isRecoveryAfterRace || weekKind === "taper" ? "E4" : "E1"),
        );
      });

      for (const wd of [...placed.keys()].sort((a, b) => a - b)) {
        const v = placed.get(wd);
        if (v && typeof v !== "string") weekDays.push(v);
      }

      // Przy małej objętości minimalne odcinki easy mogą przekroczyć limit tygodnia — przycinamy.
      const maxKm =
        lastBuild === null
          ? Number.POSITIVE_INFINITY
          : weekKind === "build"
            ? Math.floor(lastBuild * (1 + WEEK_RULES.maxVolumeIncrease) + 1e-9)
            : weekKind === "recovery"
              ? Math.floor(lastBuild * WEEK_RULES.recoveryVolumeFactor + 1e-9)
              : Number.POSITIVE_INFINITY;
      trimWeek(weekDays, maxKm, target);
    }

    const volume = weekDays.reduce((s, d) => s + d.distanceKm, 0);
    if (weekKind === "build") {
      lastBuild = volume;
      buildInRow += 1;
    } else {
      buildInRow = 0;
    }
    prevRotated = new Set(weekDays.flatMap((d) => (d.unit && isRotated(d.unit) ? [d.unit] : [])));
    weeks.push({ index, monday, phase: weekPhase, kind: weekKind, volumeKm: round1(volume) });
    days.push(...weekDays.filter((d) => d.date >= input.today));
  });

  const plan: WeekPlan[] = weeks.map((w) => ({
    kind: w.kind,
    sessions: days.filter((d) => d.week === w.index).map(toPlannedSession),
  }));
  const lastSunday = addDays(start, weeks.length * 7 - 1);
  const end = weeks.length > 0 && race.date > lastSunday ? race.date : lastSunday;
  return { start, raceDate: race.date, end, weeks, days, violations: validateBlock(plan, { level }) };
}

function isRotated(code: string): boolean {
  const u = getUnit(code);
  return u ? isRotatedUnit(u) : false;
}

/** Dzień planu → sesja do reguł. Start liczy się do km tygodnia, ale nie do limitów intensywności. */
export function toPlannedSession(day: Pick<GeneratedDay, "date" | "unit" | "distanceKm" | "workKm" | "kind">): PlannedSession {
  if (day.kind === "race") return { date: day.date, distanceKm: day.distanceKm, quality: false, long: false };
  return {
    date: day.date,
    ...(day.unit ? { unit: day.unit } : {}),
    distanceKm: day.distanceKm,
    workKm: day.workKm,
  };
}

/**
 * Najcięższy tydzień treningowy bloku (km). Bez tygodnia startu: jego km to taper plus sam start (np. 21,1 km
 * półmaratonu), więc nie mówi nic o obciążeniu treningowym. Blok złożony tylko z tygodnia startu → jego km.
 */
export function blockPeakKm(weeks: readonly Pick<GeneratedWeek, "kind" | "volumeKm">[]): number {
  const training = weeks.filter((w) => w.kind !== "race");
  const pool = training.length > 0 ? training : weeks;
  return pool.reduce((max, w) => Math.max(max, w.volumeKm), 0);
}

// --- odstępy między startami ---------------------------------------------------------

export interface RaceGap {
  min: number;
  max: number;
}

/** Ile dni odpocząć od mocnego startu po danym dystansie: 5K/10K 10–14, HM 21–28, maraton 42–56. */
export function recoveryAfterRace(distanceKm: number): RaceGap {
  switch (raceKind(distanceKm)) {
    case "5k":
    case "10k":
      return { min: 10, max: 14 };
    case "hm":
      return { min: 21, max: 28 };
    case "marathon":
      return { min: 42, max: 56 };
  }
}

export interface SpacingWarning {
  /** start, który jest za blisko poprzedniego */
  raceId: string;
  previousId: string;
  gapDays: number;
  minDays: number;
  message: string;
}

/**
 * Sprawdza odstępy przed kolejnym mocnym startem (A/B). Starty C (treningowe) nie są sprawdzane jako następne.
 * Dodatkowo półmaraton na pełnym wysiłku min. 5 tygodni przed startem A na 10 km.
 */
export function checkRaceSpacing(
  races: { id: string; date: string; distanceKm: number; priority: "A" | "B" | "C"; name: string }[],
): SpacingWarning[] {
  const sorted = [...races].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const warnings: SpacingWarning[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i]!;
    if (next.priority === "C") continue;
    for (let j = i - 1; j >= 0; j--) {
      const prev = sorted[j]!;
      const gap = daysBetween(prev.date, next.date);
      let min = recoveryAfterRace(prev.distanceKm).min;
      if (raceKind(prev.distanceKm) === "hm" && raceKind(next.distanceKm) === "10k" && next.priority === "A") min = Math.max(min, 35);
      if (prev.priority === "C" && raceKind(prev.distanceKm) !== "hm" && raceKind(prev.distanceKm) !== "marathon") continue;
      if (gap < min) {
        warnings.push({
          raceId: next.id,
          previousId: prev.id,
          gapDays: gap,
          minDays: min,
          message: `${next.name}: ${gap} ${pluralPl(gap, "dzień", "dni", "dni")} po starcie „${prev.name}”; zalecane co najmniej ${min} dni przed kolejnym mocnym startem.`,
        });
        break;
      }
    }
  }
  return warnings;
}
