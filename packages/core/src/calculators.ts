// Kalkulatory publiczne: parsowanie wejścia (polskie formaty), jednostki km/mile, tempo–czas–dystans,
// międzyczasy, prognozy na wiele dystansów, korekta trasy, „ile do życiówki”, szacunek HRmax.
// Czasy w sekundach, tempa w s/km (liczby bez zaokrąglania); do wyświetlenia przez formatDuration/formatPace.
// Import: `@wydolni/core/calculators`.

import type { Level } from "./catalog";
import { runCost } from "./nutrition";
import { DISTANCE_KM, fitnessIndex, t10kFromResult, timeForFitnessIndex, type PaceRange } from "./paces";
import { courseCorrection, predictFromFormula, predictRace, type RacePrediction } from "./predict";
import { runningCostMinetti } from "./treadmill";
import { MAX_DURATION_S, formatDuration, formatPace, paceFrom } from "./time";

// --- wejście ------------------------------------------------------------------

/** Liczba z przecinkiem albo kropką ("21,1", "21.1", "5"). null dla pustego lub niepoprawnego wejścia. */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/\s+/g, "").replace(",", ".");
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  const value = Number(s);
  return Number.isFinite(value) ? value : null;
}

/**
 * Czas lub tempo wpisane przez człowieka: "49:30", "1:45:00", "4:30".
 * Liczba bez dwukropka to minuty ("50" → 50:00, "4,5" → 4:30). Minuty i sekundy po dwukropku muszą być < 60.
 * Zwraca sekundy > 0 albo null.
 */
export function parseClock(input: string, maxSeconds = MAX_DURATION_S): number | null {
  const s = input.trim().replace(/\s+/g, "");
  if (s === "") return null;
  if (!s.includes(":")) {
    const minutes = parseDecimal(s);
    return minutes !== null && minutes > 0 && minutes * 60 <= maxSeconds ? minutes * 60 : null;
  }
  const parts = s.split(":");
  if (parts.length > 3) return null;
  const [head, ...rest] = parts;
  if (head === undefined || !/^\d+$/.test(head)) return null;
  // ostatnia część (sekundy) może mieć ułamek: "4:30,5"
  const tail = rest.map((p, i) => (i === rest.length - 1 ? parseDecimal(p) : /^\d+$/.test(p) ? Number(p) : null));
  if (tail.some((p) => p === null || p >= 60)) return null;
  if (rest.some((p) => p.length !== 2 && !p.includes(",") && !p.includes("."))) return null;
  const total = [Number(head), ...(tail as number[])].reduce((acc, part) => acc * 60 + part, 0);
  return Number.isFinite(total) && total > 0 && total <= maxSeconds ? total : null;
}

/** Liczba do wyświetlenia po polsku: przecinek dziesiętny, bez „-0,0”. */
export function formatDecimal(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "–";
  // Round the scaled value half away from zero before toFixed, which rounds the binary value: otherwise 0.95 shows
  // "0,9" while round1 gives 1 (#2209). Halves of negatives go away from zero (-3.25 → "-3,3"), as before.
  const scale = 10 ** digits;
  const fixed = ((Math.sign(value) * Math.round(Math.abs(value) * scale)) / scale).toFixed(digits);
  const clean = Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
  return clean.replace(".", ",");
}

/** Like `formatDecimal` but without trailing zeros: 5 → "5", 2.5 → "2,5", 12.349 (2 digits) → "12,35". For labels and field prefills. */
export function formatDecimalTrim(value: number, maxDigits = 2): string {
  const text = formatDecimal(value, maxDigits);
  return text.includes(",") ? text.replace(/,?0+$/, "") : text;
}

/** A change with its sign, like `formatDecimalTrim`: 0.6 → "+0,6", -0.6 → "−0,6" (a real minus, not a hyphen), 0 → "0". */
export function formatDecimalSigned(value: number, maxDigits = 1): string {
  const text = formatDecimalTrim(value, maxDigits);
  if (text.startsWith("-")) return `−${text.slice(1)}`;
  return value > 0 && text !== "0" ? `+${text}` : text;
}

/** Text that already holds a plain decimal ("1.5") → Polish comma ("1,5"). Prefer `formatDecimal` / `formatDecimalTrim` for numbers. */
export function toPolishDecimalText(text: string): string {
  return text.replace(".", ",");
}

/** Liczba całkowita na ekran: zawsze z grupowaniem tysięcy (twarda spacja), np. 6667 → "6 667". */
export function formatInt(value: number): string {
  if (!Number.isFinite(value)) return "–";
  const rounded = Math.round(value);
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  return rounded < 0 ? `\u2212${digits}` : digits;
}

/** Dystans do wyświetlenia: maks. `digits` miejsc po przecinku, bez zer na końcu ("21,1", "5", "7,46"). */
export function formatDistance(value: number, digits = 2): string {
  const text = formatDecimal(value, digits);
  return text.includes(",") ? text.replace(/,?0+$/, "") : text;
}

// --- godzina dnia ---------------------------------------------------------------

/** „8:30” / „08:30” / „8.30” → sekundy od północy (0–86399); poza 0:00–23:59 lub niepoprawne → null. */
export function parseTimeOfDay(input: string): number | null {
  const m = /^(\d{1,2})[:.,](\d{2})$/.exec(input.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 3600 + min * 60 : null;
}

/** Godzina dnia po `elapsedSeconds` od startu (zaokrąglona do pełnej sekundy), „HH:MM:SS”; przechodzi przez północ. */
export function clockAfter(startSeconds: number, elapsedSeconds: number): string {
  const total = Math.round(startSeconds + elapsedSeconds);
  const day = 86400;
  const t = ((total % day) + day) % day;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
}

// --- jednostki ------------------------------------------------------------------

export const KM_PER_MILE = 1.609344;

export type DistanceUnit = "km" | "mi";

/** Wartość w danej jednostce → km. */
export function toKm(value: number, unit: DistanceUnit): number {
  return unit === "mi" ? value * KM_PER_MILE : value;
}

/** km → wartość w danej jednostce. */
export function fromKm(km: number, unit: DistanceUnit): number {
  return unit === "mi" ? km / KM_PER_MILE : km;
}

/** Tempo s/km → s na jednostkę (km albo milę). */
export function paceInUnit(secondsPerKm: number, unit: DistanceUnit): number {
  return unit === "mi" ? secondsPerKm * KM_PER_MILE : secondsPerKm;
}

/** Tempo s na jednostkę → s/km. */
export function paceToPerKm(secondsPerUnit: number, unit: DistanceUnit): number {
  return unit === "mi" ? secondsPerUnit / KM_PER_MILE : secondsPerUnit;
}

// --- wejście z klawiatury telefonu ---------------------------------------------
// Na Androidzie klawiatura liczbowa nie ma dwukropka, więc w polach czasu i tempa kropka/przecinek bez dwukropka
// znaczy to samo co dwukropek: „4.05” = „4,05” = „4:05”, „1.39.17” = „1:39:17”. Sama liczba nadal = minuty („45” = 45:00).

/** Kropki i przecinki → dwukropki, gdy dwukropka nie ma ("4.05" → "4:05"). Z dwukropkiem tekst bez zmian ("4:30,5"). */
export function normalizeClock(text: string): string {
  return text.includes(":") ? text : text.replace(/[.,]/g, ":");
}

/** `parseClock` po `normalizeClock`: czas/tempo wpisane na telefonie → sekundy albo null. */
export function parseClockPhone(text: string): number | null {
  return parseClock(normalizeClock(text));
}

/** Tempo wpisane na telefonie na jednostkę `unit` → s/km albo null. */
export function parsePacePhone(text: string, unit: DistanceUnit): number | null {
  const s = parseClockPhone(text);
  return s === null ? null : paceToPerKm(s, unit);
}

/** Liczba w przedziale (min, max]: poniżej lub równa min albo powyżej max → null. */
export function parseNumberInRange(text: string, min = 0, max = Number.POSITIVE_INFINITY): number | null {
  const n = parseDecimal(text);
  return n !== null && n > min && n <= max ? n : null;
}

/** Liczba z pola tekstowego w zakresie domkniętym [min, max] (także ujemna: „−5” i „-5”); null poza zakresem. */
export function parseDecimalInRange(text: string, min: number, max: number): number | null {
  const trimmed = text.trim().replace("\u2212", "-");
  const negative = trimmed.startsWith("-");
  const n = parseDecimal(negative ? trimmed.slice(1) : trimmed);
  if (n === null) return null;
  const value = negative ? -n : n;
  return value >= min && value <= max ? value : null;
}

/** Prędkość km/h z tempa s/km. */
export function speedKmh(secondsPerKm: number): number | null {
  return secondsPerKm > 0 && Number.isFinite(secondsPerKm) ? 3600 / secondsPerKm : null;
}

/** Tempo s/km z prędkości km/h (odwrotność `speedKmh`). */
export function paceFromSpeedKmh(kmh: number): number | null {
  return kmh > 0 && Number.isFinite(kmh) ? 3600 / kmh : null;
}

/** Prędkość m/s z tempa s/km (np. 5:00 min/km = 3,33 m/s). */
export function speedMs(secondsPerKm: number): number | null {
  return secondsPerKm > 0 && Number.isFinite(secondsPerKm) ? 1000 / secondsPerKm : null;
}

/** Tempo s/km z prędkości m/s (odwrotność `speedMs`). */
export function paceFromSpeedMs(ms: number): number | null {
  return ms > 0 && Number.isFinite(ms) ? 1000 / ms : null;
}

export interface SpeedPaceRow {
  paceSecPerKm: number;
  kmh: number;
}

/** Tabela tempo → prędkość (km/h) od `fromSec` do `toSec` s/km co `stepSec`; pusta przy złych granicach. */
export function speedPaceTable(fromSec = 180, toSec = 540, stepSec = 15): SpeedPaceRow[] {
  if (!(fromSec > 0) || !(stepSec > 0) || toSec < fromSec || (toSec - fromSec) / stepSec > 1000) return [];
  const rows: SpeedPaceRow[] = [];
  for (let sec = fromSec; sec <= toSec + 1e-9; sec += stepSec) rows.push({ paceSecPerKm: sec, kmh: 3600 / sec });
  return rows;
}

/** Tabela prędkość (km/h) → tempo (s/km) od `fromKmh` do `toKmh` co `stepKmh` — np. do ustawień bieżni; pusta przy złych granicach. */
export function kmhPaceTable(fromKmh = 8, toKmh = 20, stepKmh = 0.5): SpeedPaceRow[] {
  if (!(fromKmh > 0) || !(stepKmh > 0) || toKmh < fromKmh || (toKmh - fromKmh) / stepKmh > 1000) return [];
  const rows: SpeedPaceRow[] = [];
  const count = Math.round((toKmh - fromKmh) / stepKmh);
  for (let i = 0; i <= count; i++) {
    const kmh = fromKmh + i * stepKmh;
    rows.push({ paceSecPerKm: 3600 / kmh, kmh });
  }
  return rows;
}

export interface MsPaceRow {
  ms: number;
  kmh: number;
  paceSecPerKm: number;
  time5kSec: number;
  time10kSec: number;
}

/** Tabela prędkość (m/s) → tempo, km/h oraz czasy na 5 i 10 km; krok liczony na dziesiątych części, bez dryfu zmiennoprzecinkowego. */
export function msPaceTable(fromMs = 2, toMs = 7, stepMs = 0.1): MsPaceRow[] {
  if (!(fromMs > 0) || !(stepMs > 0) || toMs < fromMs || (toMs - fromMs) / stepMs > 1000) return [];
  const count = Math.round((toMs - fromMs) / stepMs);
  const rows: MsPaceRow[] = [];
  for (let i = 0; i <= count; i++) {
    const ms = Math.round((fromMs + i * stepMs) * 1000) / 1000;
    const paceSecPerKm = 1000 / ms;
    rows.push({ ms, kmh: ms * 3.6, paceSecPerKm, time5kSec: paceSecPerKm * 5, time10kSec: paceSecPerKm * 10 });
  }
  return rows;
}

/** Wiersz tabeli „cel na bieżni”: dystans, czas mety, potrzebna prędkość (km/h) i tempo (s/km). */
export interface TreadmillGoalRow {
  distance: "5k" | "10k" | "hm";
  timeSeconds: number;
  kmh: number;
  paceSecPerKm: number;
}

/** Typowe czasy mety do tabeli bieżni (w sekundach) — 5 km, 10 km, półmaraton. */
export const TREADMILL_GOAL_TIMES: Record<TreadmillGoalRow["distance"], readonly number[]> = {
  "5k": [20 * 60, 22 * 60 + 30, 25 * 60, 27 * 60 + 30, 30 * 60, 35 * 60],
  "10k": [40 * 60, 45 * 60, 50 * 60, 55 * 60, 60 * 60, 70 * 60],
  hm: [90 * 60, 105 * 60, 120 * 60, 135 * 60, 150 * 60],
};

/** Cele na bieżnię: jaką prędkość ustawić (km/h) i jakie to tempo, żeby przebiec dystans w danym czasie. Liczby z core, nie z AI. */
export function treadmillGoalTable(): TreadmillGoalRow[] {
  const rows: TreadmillGoalRow[] = [];
  for (const distance of ["5k", "10k", "hm"] as const) {
    for (const timeSeconds of TREADMILL_GOAL_TIMES[distance]) {
      const paceSecPerKm = timeSeconds / DISTANCE_KM[distance];
      rows.push({ distance, timeSeconds, kmh: 3600 / paceSecPerKm, paceSecPerKm });
    }
  }
  return rows;
}

/** Dystans w drugiej jednostce (km → mile albo mile → km); null przy wartości ≤ 0 lub niepoprawnej. */
export function convertDistance(value: number, from: DistanceUnit): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  return fromKm(toKm(value, from), from === "km" ? "mi" : "km");
}

/** Popularne dystanse startowe w km i milach (wartości liczone, nie wpisane ręcznie). */
export function popularDistancesTable(): { id: "5k" | "10k" | "hm" | "marathon"; km: number; miles: number }[] {
  return (["5k", "10k", "hm", "marathon"] as const).map((id) => {
    const km = DISTANCE_KM[id];
    return { id, km, miles: fromKm(km, "mi") };
  });
}

/** Prędkość mph z tempa s/km (bieżnie z prędkością w milach). */
export function speedMph(secondsPerKm: number): number | null {
  const kmh = speedKmh(secondsPerKm);
  return kmh === null ? null : kmh / KM_PER_MILE;
}

/** Przedział tempa "4:30–4:45" (s/km → w danej jednostce); jedno tempo, gdy po zaokrągleniu końce są równe. */
export function formatPaceRange(range: PaceRange, unit: DistanceUnit = "km"): string {
  const fast = formatPace(paceInUnit(range.fast, unit));
  const slow = formatPace(paceInUnit(range.slow, unit));
  return fast === slow ? fast : `${fast}–${slow}`;
}

/** Przedział czasu "1:41:24–1:43:53"; jeden czas, gdy po zaokrągleniu końce są równe. */
export function formatTimeRange(fast: number, slow: number): string {
  const a = formatDuration(fast);
  const b = formatDuration(slow);
  return a === b ? a : `${a}–${b}`;
}

// --- dystanse startowe ----------------------------------------------------------------

export const RACE_DISTANCES = [
  { id: "1500m", km: 1.5 },
  { id: "mile", km: KM_PER_MILE },
  { id: "3k", km: 3 },
  { id: "5k", km: DISTANCE_KM["5k"] },
  { id: "10k", km: DISTANCE_KM["10k"] },
  { id: "15k", km: 15 },
  { id: "hm", km: DISTANCE_KM.hm },
  { id: "30k", km: 30 },
  { id: "marathon", km: DISTANCE_KM.marathon },
  { id: "50k", km: 50 },
  { id: "100k", km: 100 },
] as const;

export type RaceDistanceId = (typeof RACE_DISTANCES)[number]["id"];

export function raceDistanceKm(id: RaceDistanceId): number {
  return RACE_DISTANCES.find((d) => d.id === id)!.km;
}

/** Krótkie dystanse dla kalkulatora „Tempo na krótkich dystansach” (1000 m, 1500 m, mila, 3 km). */
export const SHORT_DISTANCES = [
  { id: "1000m", km: 1 },
  { id: "1500m", km: 1.5 },
  { id: "mile", km: KM_PER_MILE },
  { id: "3k", km: 3 },
] as const;

export type ShortDistanceId = (typeof SHORT_DISTANCES)[number]["id"];

/** Czasy [s] na każdym krótkim dystansie przy stałym tempie [s/km]; null dla niedodatniego tempa. */
export function shortDistanceTimes(paceSecPerKm: number): { id: ShortDistanceId; km: number; timeSeconds: number }[] | null {
  if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) return null;
  return SHORT_DISTANCES.map((d) => ({ id: d.id, km: d.km, timeSeconds: paceSecPerKm * d.km }));
}

/** Dystanse, dla których prognozy mają sens (wzory opisują wysiłek od kilku do ok. 240 minut). */
export const PREDICTION_RANGE_KM = { min: 1.5, max: DISTANCE_KM.marathon } as const;

/** Dystanse w tabeli prognoz. */
export const PREDICTION_TARGETS: readonly RaceDistanceId[] = ["1500m", "mile", "3k", "5k", "10k", "15k", "hm", "30k", "marathon"];

/** Distances offered as the headline of the prediction result, shortest first (the "next race up" ladder). */
const PREDICTION_HEADLINES: readonly RaceDistanceId[] = ["5k", "10k", "hm", "marathon"];

/**
 * The distance whose predicted time is shown first: the next common race above the source distance
 * (10 km → half marathon). `null` when the source is already a marathon or longer — then there is no obvious "next".
 */
export function predictionHeadlineTarget(sourceKm: number): RaceDistanceId | null {
  return PREDICTION_HEADLINES.find((id) => raceDistanceKm(id) > sourceKm * 1.05) ?? null;
}

// --- tempo, czas, dystans ------------------------------------------------------------

export type SolveFor = "pace" | "time" | "distance";

export interface PaceTimeDistance {
  distanceKm: number;
  timeSeconds: number;
  paceSecPerKm: number;
  speedKmh: number;
  speedMph: number;
}

/** Trzecia wartość z dwóch pozostałych. Wejście w km i s/km; null przy brakującej lub niedodatniej wartości. */
export function solvePaceTimeDistance(input: {
  solveFor: SolveFor;
  distanceKm?: number | null;
  timeSeconds?: number | null;
  paceSecPerKm?: number | null;
}): PaceTimeDistance | null {
  const positive = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
  let distanceKm: number;
  let timeSeconds: number;
  let paceSecPerKm: number;
  switch (input.solveFor) {
    case "pace": {
      if (!positive(input.distanceKm) || !positive(input.timeSeconds)) return null;
      distanceKm = input.distanceKm;
      timeSeconds = input.timeSeconds;
      paceSecPerKm = timeSeconds / distanceKm;
      break;
    }
    case "time": {
      if (!positive(input.distanceKm) || !positive(input.paceSecPerKm)) return null;
      distanceKm = input.distanceKm;
      paceSecPerKm = input.paceSecPerKm;
      timeSeconds = distanceKm * paceSecPerKm;
      break;
    }
    case "distance": {
      if (!positive(input.timeSeconds) || !positive(input.paceSecPerKm)) return null;
      timeSeconds = input.timeSeconds;
      paceSecPerKm = input.paceSecPerKm;
      distanceKm = timeSeconds / paceSecPerKm;
      break;
    }
  }
  return {
    distanceKm,
    timeSeconds,
    paceSecPerKm,
    speedKmh: 3600 / paceSecPerKm,
    speedMph: 3600 / paceSecPerKm / KM_PER_MILE,
  };
}

export interface Split {
  /** dystans od startu w km */
  distanceKm: number;
  /** czas od startu w s */
  elapsedSeconds: number;
}

/** Maksymalna liczba wierszy międzyczasów (100 km co 0,5 km). */
export const MAX_SPLITS = 200;

/**
 * Międzyczasy przy równym tempie co `stepKm`; ostatni zawsze na mecie (np. 21,0975 km).
 * Pusta lista przy niepoprawnym wejściu lub zbyt wielu wierszach.
 */
export function evenSplits(distanceKm: number, timeSeconds: number, stepKm: number): Split[] {
  if (![distanceKm, timeSeconds, stepKm].every(Number.isFinite) || !(distanceKm > 0) || !(timeSeconds > 0) || !(stepKm > 0)) return [];
  const count = Math.ceil(distanceKm / stepKm - 1e-9);
  if (count > MAX_SPLITS) return [];
  const pace = timeSeconds / distanceKm;
  return Array.from({ length: count }, (_, i) => {
    const km = Math.min(distanceKm, (i + 1) * stepKm);
    return { distanceKm: km, elapsedSeconds: km * pace };
  });
}

export interface RaceTimeFromPace {
  distanceKm: number;
  paceSecPerKm: number;
  timeSeconds: number;
  /** czas na półmetku (połowa dystansu) */
  halfSeconds: number;
  /** międzyczasy co `stepKm` (domyślnie 5 km) i na mecie */
  splits: Split[];
}

/** Czas na dystansie startowym przy stałym tempie + międzyczasy co 5 km (wspólne dla „czas maratonu/półmaratonu z tempa”). */
export function raceTimeFromPace(distanceKm: number, paceSecPerKm: number, stepKm = 5): RaceTimeFromPace | null {
  const r = solvePaceTimeDistance({ solveFor: "time", distanceKm, paceSecPerKm });
  if (!r) return null;
  return {
    distanceKm,
    paceSecPerKm,
    timeSeconds: r.timeSeconds,
    halfSeconds: r.timeSeconds / 2,
    splits: evenSplits(distanceKm, r.timeSeconds, stepKm),
  };
}

/** Zakres dystansu (m) w teście Coopera, dla którego pokazujemy szacunek. */
export const COOPER_RANGE_M = { min: 800, max: 5000 } as const;

/**
 * Szacunek VO2max (ml/kg/min) z dystansu przebiegniętego w 12 minut — wzór Coopera (1968):
 * (dystans [m] − 504,9) / 44,73. Zwraca null poza zakresem `COOPER_RANGE_M` albo gdy wynik ≤ 0.
 * To przybliżenie, nie pomiar laboratoryjny.
 */
export function vo2maxCooper(distanceM: number): number | null {
  if (!Number.isFinite(distanceM) || distanceM < COOPER_RANGE_M.min || distanceM > COOPER_RANGE_M.max) return null;
  const v = (distanceM - 504.9) / 44.73;
  return v > 0 ? v : null;
}

/** Dystanse (km), na które przeliczamy wynik testu Coopera. */
export const COOPER_EQUIVALENT_KM = [5, 10, 21.0975] as const;

export interface CooperEquivalent {
  distanceKm: number;
  timeSeconds: number;
  paceSPerKm: number;
}

/**
 * Orientacyjne czasy na 5 km, 10 km i półmaratonie z dystansu przebiegniętego w 12 minut:
 * wynik testu to indeks formy (Daniels–Gilbert, jak w `fitnessIndex`), a z niego czas na dystansie.
 * Tylko dla zakresu `COOPER_RANGE_M`; null przy złym wejściu. Test 12 min nie mówi nic o wytrzymałości
 * na długim dystansie, więc półmaraton to górna granica, nie obietnica.
 */
export function cooperEquivalents(distanceM: number): CooperEquivalent[] | null {
  if (vo2maxCooper(distanceM) === null) return null;
  const index = fitnessIndex(distanceM / 1000, 12 * 60);
  if (index === null) return null;
  const rows: CooperEquivalent[] = [];
  for (const distanceKm of COOPER_EQUIVALENT_KM) {
    const timeSeconds = timeForFitnessIndex(index, distanceKm);
    const paceSPerKm = timeSeconds === null ? null : paceFrom(timeSeconds, distanceKm);
    if (timeSeconds === null || paceSPerKm === null) return null;
    rows.push({ distanceKm, timeSeconds, paceSPerKm });
  }
  return rows;
}

/** Największe odchylenie tempa połówek w negatywnym splicie (±%). */
export const MAX_NEGATIVE_SPLIT_PERCENT = 10;

/**
 * Międzyczasy z negatywnym splitem: pierwsza połowa dystansu w tempie średnim +`percent`%,
 * druga w średnim −`percent`% (tempo stałe w połówce). Suma zawsze = `timeSeconds`.
 * `percent` = 0 daje to samo co `evenSplits`. Pusta lista przy złym wejściu.
 */
export function negativeSplits(distanceKm: number, timeSeconds: number, stepKm: number, percent: number): Split[] {
  if (!Number.isFinite(percent) || percent < 0 || percent > MAX_NEGATIVE_SPLIT_PERCENT) return [];
  const even = evenSplits(distanceKm, timeSeconds, stepKm);
  if (even.length === 0 || percent === 0) return even;
  const avg = timeSeconds / distanceKm;
  const slow = avg * (1 + percent / 100);
  const fast = avg * (1 - percent / 100);
  const half = distanceKm / 2;
  return even.map(({ distanceKm: km }) => ({
    distanceKm: km,
    elapsedSeconds: km <= half ? km * slow : half * slow + (km - half) * fast,
  }));
}

// --- prognozy i tempa treningowe ----------------------------------------------------------

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/**
 * T10K (s/km) z dowolnego wyniku. 5 km, 10 km i półmaraton — współczynnikami (t10kFromResult),
 * inne dystanse — przez prognozę 10 km ze wzoru Danielsa–Gilberta.
 */
export function t10kFromAnyResult(distanceKm: number, timeSeconds: number): number | null {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(timeSeconds)) return null;
  if (!(distanceKm > 0) || !(timeSeconds > 0)) return null;
  if (near(distanceKm, DISTANCE_KM["10k"])) return t10kFromResult({ kind: "10k", timeSeconds });
  if (near(distanceKm, DISTANCE_KM["5k"])) return t10kFromResult({ kind: "5k", timeSeconds });
  if (near(distanceKm, DISTANCE_KM.hm)) return t10kFromResult({ kind: "hm", timeSeconds });
  const tenK = predictFromFormula(timeSeconds, distanceKm, DISTANCE_KM["10k"]);
  return tenK === null ? null : paceFrom(tenK, DISTANCE_KM["10k"]);
}

export interface PredictionRow {
  distanceKm: number;
  prediction: RacePrediction;
}

/** Prognozy (Riegel + wzór Danielsa–Gilberta, przedział) dla listy dystansów; pomija dystans wyjściowy. */
export function predictionTable(timeSeconds: number, fromKm: number, targetsKm: readonly number[]): PredictionRow[] {
  return targetsKm.flatMap((km) => {
    if (near(km, fromKm)) return [];
    const prediction = predictRace(timeSeconds, fromKm, km);
    return prediction ? [{ distanceKm: km, prediction }] : [];
  });
}

/** Prognoza maratonu (42,195 km) z wyniku na innym dystansie; null, gdy wynik jest już na dystansie maratonu. */
export function marathonPrediction(timeSeconds: number, fromKm: number): PredictionRow | null {
  return predictionTable(timeSeconds, fromKm, [raceDistanceKm("marathon")])[0] ?? null;
}

/** Typowe czasy na 5 km (s) w tabeli przeliczeń wyników: 20:00 … 35:00 co 2:30 (7 wierszy). */
export const CONVERSION_TABLE_5K_SECONDS: readonly number[] = [1200, 1350, 1500, 1650, 1800, 1950, 2100];

/** Typowe czasy półmaratonu (s) w tabeli „półmaraton → maraton”: 1:30:00 … 2:30:00 (8 wierszy). */
export const CONVERSION_TABLE_HM_SECONDS: readonly number[] = [5400, 6000, 6300, 6600, 7200, 7800, 8400, 9000];

export interface ConversionRow {
  fromSeconds: number;
  /** czas na kolejnych dystansach docelowych wg wzoru Riegela (T2 = T1·(D2/D1)^1,06), w kolejności `targetsKm` */
  targets: { distanceKm: number; seconds: number }[];
}

/** Tabela przeliczeń: czas z jednego dystansu na inne wg wzoru Riegela (ten sam wzór co `predictRace().riegel`). */
export function riegelConversionTable(fromKm: number, timesSeconds: readonly number[], targetsKm: readonly number[]): ConversionRow[] {
  return timesSeconds.flatMap((fromSeconds) => {
    const targets = targetsKm.flatMap((distanceKm) => {
      const r = predictRace(fromSeconds, fromKm, distanceKm);
      return r ? [{ distanceKm, seconds: r.riegel }] : [];
    });
    return targets.length === targetsKm.length ? [{ fromSeconds, targets }] : [];
  });
}

// --- indeks formy ---------------------------------------------------------------

export interface FitnessIndexSummary {
  /** indeks formy (szacowany VO₂max wg Danielsa–Gilberta), ml/kg/min */
  index: number;
  /** równoważne czasy na 5 km, 10 km, półmaratonie i maratonie (łącznie z dystansem wyjściowym) */
  equivalents: { distanceKm: number; seconds: number }[];
  /** tempo 10 km (s/km) z tego samego wyniku — baza `trainingPaces` */
  t10k: number;
}

const FITNESS_INDEX_DISTANCES_KM = [DISTANCE_KM["5k"], DISTANCE_KM["10k"], DISTANCE_KM.hm, DISTANCE_KM.marathon] as const;

/** Indeks formy z wyniku + równoważne czasy na 5 km, 10 km, półmaratonie i maratonie. Poza zakresem indeksu 15–95 → null. */
export function fitnessIndexSummary(distanceKm: number, timeSeconds: number): FitnessIndexSummary | null {
  const index = fitnessIndex(distanceKm, timeSeconds);
  const t10k = t10kFromAnyResult(distanceKm, timeSeconds);
  if (index === null || t10k === null || !(index >= 15 && index <= 95)) return null;
  const equivalents = FITNESS_INDEX_DISTANCES_KM.flatMap((km) => {
    const seconds = timeForFitnessIndex(index, km);
    return seconds === null ? [] : [{ distanceKm: km, seconds }];
  });
  return { index, equivalents, t10k };
}

// --- trasa --------------------------------------------------------------------

export interface CourseAdjusted {
  /** sekundy do dodania do czasu na płaskim (ujemne = trasa szybsza) */
  correctionSeconds: number;
  timeSeconds: number;
  paceSecPerKm: number;
}

/** Czas na trasie z przewyższeniem z czasu na płaskim (courseCorrection z predict.ts). */
export function courseAdjustedTime(input: {
  distanceKm: number;
  flatTimeSeconds: number;
  elevationGainM: number;
  /** domyślnie = przewyższenie (pętla) */
  elevationLossM?: number;
}): CourseAdjusted | null {
  const pace = paceFrom(input.flatTimeSeconds, input.distanceKm);
  if (pace === null || !(input.elevationGainM >= 0)) return null;
  if (input.elevationLossM !== undefined && !(input.elevationLossM >= 0)) return null;
  const correctionSeconds = courseCorrection({
    elevationGainM: input.elevationGainM,
    elevationLossM: input.elevationLossM,
    paceSecPerKm: pace,
  });
  const timeSeconds = input.flatTimeSeconds + correctionSeconds;
  return { correctionSeconds, timeSeconds, paceSecPerKm: timeSeconds / input.distanceKm };
}

/** Nachylenia, między którymi rozpinamy przedział czasu na trasie: łagodne (ulica) i strome (górskie ścieżki). */
export const COURSE_RANGE_GRADES = { gentle: 3, steep: 12 } as const;
/** Najwięcej, ile metrów płaskiego oddaje 1 m zbiegu — ta sama praktyczna granica co w `COURSE_COST_DEFAULTS`. */
const DOWNHILL_CREDIT_CAP_M = 4.5;

/**
 * Metry płaskiego, które „kosztuje” 1 m podbiegu (up) i oddaje 1 m zbiegu (down) przy nachyleniu `gradePercent`
 * (Minetti i in. 2002, koszt energetyczny biegu): (Cr(i)/Cr(0) − 1)/i oraz (1 − Cr(−i)/Cr(0))/i; zwrot zbiegu
 * ograniczony do 4,5 m, bo w praktyce odzyskuje się mniej niż w teorii.
 */
export function courseCostAtGrade(gradePercent: number): { upFlatEquivalentM: number; downFlatEquivalentM: number } | null {
  if (!Number.isFinite(gradePercent) || gradePercent < 1 || gradePercent > 30) return null;
  const g = gradePercent / 100;
  const flat = runningCostMinetti(0);
  const up = (runningCostMinetti(g) / flat - 1) / g;
  const down = (1 - runningCostMinetti(-g) / flat) / g;
  return { upFlatEquivalentM: up, downFlatEquivalentM: Math.min(down, DOWNHILL_CREDIT_CAP_M) };
}

export interface CourseTimeRange {
  /** łagodne podbiegi (~3 %) — szybszy kraniec przedziału */
  fast: CourseAdjusted;
  /** strome podbiegi (~12 %) — wolniejszy kraniec przedziału */
  slow: CourseAdjusted;
}

/**
 * Czas na trasie z przewyższeniem jako przedział: ten sam model co `courseAdjustedTime`, ale koszt podbiegu
 * liczony dla łagodnych (3 %) i stromych (12 %) nachyleń, bo profil trasy zwykle nie jest znany.
 * Nie uwzględnia techniczności terenu, nawierzchni, wysokości ani zmęczenia — na ścieżkach realny czas bywa dłuższy.
 */
export function courseTimeRange(input: {
  distanceKm: number;
  flatTimeSeconds: number;
  elevationGainM: number;
  elevationLossM?: number;
}): CourseTimeRange | null {
  const pace = paceFrom(input.flatTimeSeconds, input.distanceKm);
  if (pace === null || !(input.elevationGainM >= 0)) return null;
  if (input.elevationLossM !== undefined && !(input.elevationLossM >= 0)) return null;
  const at = (gradePercent: number): CourseAdjusted => {
    const costs = courseCostAtGrade(gradePercent)!;
    const correctionSeconds = courseCorrection(
      { elevationGainM: input.elevationGainM, elevationLossM: input.elevationLossM, paceSecPerKm: pace },
      costs,
    );
    const timeSeconds = input.flatTimeSeconds + correctionSeconds;
    return { correctionSeconds, timeSeconds, paceSecPerKm: timeSeconds / input.distanceKm };
  };
  return { fast: at(COURSE_RANGE_GRADES.gentle), slow: at(COURSE_RANGE_GRADES.steep) };
}

// --- kilometry-wysiłek (trail / ultra) ------------------------------------------------

/** Ile metrów podbiegu liczymy jako 1 km wysiłku — zwyczajowa reguła biegów górskich („km-effort”: km + przewyższenie/100). */
export const KM_EFFORT_GAIN_PER_KM = 100;

export interface KmEffort {
  /** dystans + przewyższenie/100 [km-effort] */
  effortKm: number;
  /** ile „km wysiłku” dokłada samo przewyższenie */
  fromGainKm: number;
  /** tempo na 1 km-effort przy zadanym czasie [s]; null bez czasu */
  paceSecPerEffortKm: number | null;
}

/**
 * Dystans [km] i przewyższenie w górę [m] → km-effort (km + D+/100). Z czasem [s] liczy też tempo na km-effort,
 * którym można porównać trasy o różnym profilu. Szacunek orientacyjny: nie uwzględnia zbiegów, terenu ani zmęczenia.
 */
export function kmEffort(distanceKm: number, elevationGainM: number, timeSeconds?: number): KmEffort | null {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0 || !Number.isFinite(elevationGainM) || elevationGainM < 0) return null;
  const fromGainKm = elevationGainM / KM_EFFORT_GAIN_PER_KM;
  const effortKm = distanceKm + fromGainKm;
  const paceSecPerEffortKm = timeSeconds !== undefined && Number.isFinite(timeSeconds) && timeSeconds > 0 ? timeSeconds / effortKm : null;
  return { effortKm, fromGainKm, paceSecPerEffortKm };
}

// --- limit czasowy na punkcie kontrolnym (trail / ultra) -------------------------------

export interface CutoffMargin {
  /** km-effort do punktu (dystans + D+/100) */
  effortKm: number;
  /** średnie tempo [s/km] potrzebne, by zmieścić się w limicie */
  requiredPaceSecPerKm: number;
  /** tempo [s] na km-effort potrzebne do limitu */
  requiredPaceSecPerEffortKm: number;
  /** szacowany czas dotarcia [s] z własnego tempa na km-effort; null bez tempa */
  estimatedSeconds: number | null;
  /** zapas [s] do limitu (ujemny = brakuje); null bez tempa */
  marginSeconds: number | null;
  /** tempo [s] na km-effort potrzebne w ruchu, gdy z limitu odejmiemy postoje; null bez postojów */
  requiredMovingPaceSecPerEffortKm: number | null;
}

/**
 * Dystans [km] i D+ [m] do punktu kontrolnego, limit czasu od startu [s] i opcjonalnie własne tempo na km-effort [s]
 * → wymagane tempo i zapas do limitu. Opcjonalne postoje na punktach [s] doliczają się do czasu dotarcia i pomniejszają czas w ruchu.
 * Szacunek orientacyjny (reguła km-effort): bez zbiegów i zmęczenia.
 */
export function cutoffMargin(
  distanceKm: number,
  elevationGainM: number,
  cutoffSeconds: number,
  ownPaceSecPerEffortKm?: number,
  stopsSeconds: number = 0,
): CutoffMargin | null {
  const effort = kmEffort(distanceKm, elevationGainM);
  if (effort === null || !Number.isFinite(cutoffSeconds) || cutoffSeconds <= 0) return null;
  // postoje na punktach (opcjonalne): ≥ 0 i krótsze niż limit, inaczej wynik nie ma sensu
  if (!Number.isFinite(stopsSeconds) || stopsSeconds < 0 || stopsSeconds >= cutoffSeconds) return null;
  const hasOwn = ownPaceSecPerEffortKm !== undefined && Number.isFinite(ownPaceSecPerEffortKm) && ownPaceSecPerEffortKm > 0;
  const estimatedSeconds = hasOwn ? ownPaceSecPerEffortKm * effort.effortKm + stopsSeconds : null;
  return {
    effortKm: effort.effortKm,
    requiredPaceSecPerKm: cutoffSeconds / distanceKm,
    requiredPaceSecPerEffortKm: cutoffSeconds / effort.effortKm,
    estimatedSeconds,
    marginSeconds: estimatedSeconds === null ? null : cutoffSeconds - estimatedSeconds,
    requiredMovingPaceSecPerEffortKm: stopsSeconds > 0 ? (cutoffSeconds - stopsSeconds) / effort.effortKm : null,
  };
}

// --- międzyczasy na punktach trasy górskiej (trail / ultra) ------------------------------

export interface AidPoint {
  /** dystans od startu [km] */
  km: number;
  /** przewyższenie w górę od startu, narastająco [m] */
  gainM: number;
}

export interface EffortSplitRow {
  km: number;
  gainM: number;
  /** długość i D+ odcinka od poprzedniego punktu */
  sectionKm: number;
  sectionGainM: number;
  /** planowany czas odcinka i czas narastająco [s] */
  sectionSeconds: number;
  cumulativeSeconds: number;
  /** średnie tempo odcinka [s/km] */
  paceSecPerKm: number;
}

/**
 * Punkty trasy (km i D+ narastająco, rosnące; start to 0/0) i czas docelowy [s] → plan czasu na każdym punkcie.
 * Czas dzielimy proporcjonalnie do km-effort odcinka (km + D+/100), więc podbiegi dostają więcej czasu.
 * Orientacja: bez zbiegów, postojów na punktach i zmęczenia. null dla błędnych danych (km nie rosną, D+ maleje).
 */
export function effortSplits(points: readonly AidPoint[], targetSeconds: number): EffortSplitRow[] | null {
  if (points.length === 0 || points.length > 50 || !Number.isFinite(targetSeconds) || targetSeconds <= 0) return null;
  let prevKm = 0;
  let prevGain = 0;
  const sections: { point: AidPoint; km: number; gain: number; effort: number }[] = [];
  for (const point of points) {
    if (!Number.isFinite(point.km) || !Number.isFinite(point.gainM) || point.km <= prevKm || point.gainM < prevGain) return null;
    const km = point.km - prevKm;
    const gain = point.gainM - prevGain;
    sections.push({ point, km, gain, effort: km + gain / KM_EFFORT_GAIN_PER_KM });
    prevKm = point.km;
    prevGain = point.gainM;
  }
  const totalEffort = sections.reduce((sum, s) => sum + s.effort, 0);
  let cumulative = 0;
  return sections.map((s) => {
    const sectionSeconds = (targetSeconds * s.effort) / totalEffort;
    cumulative += sectionSeconds;
    return {
      km: s.point.km,
      gainM: s.point.gainM,
      sectionKm: s.km,
      sectionGainM: s.gain,
      sectionSeconds,
      cumulativeSeconds: cumulative,
      paceSecPerKm: sectionSeconds / s.km,
    };
  });
}

// --- prędkość pionowa (trail / ultra) -------------------------------------------------

export interface VerticalSpeed {
  /** metry w górę na godzinę */
  metersPerHour: number;
  /** czas [s] na 1000 m przewyższenia w tym tempie */
  secondsPer1000m: number;
}

/**
 * Przewyższenie w górę [m] i czas podbiegu [s] → prędkość pionowa [m/h] (VAM) i czas na 1000 m D+.
 * Orientacyjna miara tempa na podbiegach; nie uwzględnia nachylenia, terenu ani zmęczenia.
 */
export function verticalSpeed(gainM: number, timeSeconds: number): VerticalSpeed | null {
  if (!Number.isFinite(gainM) || gainM <= 0 || !Number.isFinite(timeSeconds) || timeSeconds <= 0) return null;
  const metersPerHour = (gainM * 3600) / timeSeconds;
  return { metersPerHour, secondsPer1000m: (1000 * 3600) / metersPerHour };
}

/**
 * Odwrotność prędkości pionowej: przewyższenie w górę [m] i własne tempo pionowe [m/h] → czas podejścia [s].
 * Orientacyjnie: tempo pionowe z jednego podbiegu nie przenosi się wprost na długi bieg (zmęczenie, nachylenie, teren).
 * Zwraca null dla niepoprawnych albo niedodatnich wartości; tempo powyżej 3000 m/h traktujemy jak literówkę.
 */
export const MAX_VERTICAL_SPEED_M_PER_H = 3000;
export function climbTime(gainM: number, metersPerHour: number): number | null {
  if (!Number.isFinite(gainM) || gainM <= 0 || !Number.isFinite(metersPerHour) || metersPerHour <= 0) return null;
  if (metersPerHour > MAX_VERTICAL_SPEED_M_PER_H) return null;
  return (gainM * 3600) / metersPerHour;
}

// --- czas netto i brutto ------------------------------------------------------------

export interface NetTime {
  /** czas netto [s] = czas oficjalny (brutto) − opóźnienie przekroczenia linii startu */
  netSeconds: number;
  /** tempo netto [s/km]; null bez dystansu */
  paceSecPerKm: number | null;
  /** o ile krócej niż brutto [s] */
  savedSeconds: number;
}

/**
 * Czas netto (od przekroczenia linii startu) z czasu brutto (od wystrzału) i opóźnienia przekroczenia linii.
 * Zwraca null, gdy czas ≤ 0, opóźnienie < 0 albo opóźnienie ≥ czasu brutto. Zaokrąglanie dopiero przy wyświetlaniu.
 */
export function netGunTime(grossSeconds: number, startDelaySeconds: number, distanceKm?: number): NetTime | null {
  if (!Number.isFinite(grossSeconds) || grossSeconds <= 0) return null;
  if (!Number.isFinite(startDelaySeconds) || startDelaySeconds < 0 || startDelaySeconds >= grossSeconds) return null;
  const netSeconds = grossSeconds - startDelaySeconds;
  const paceSecPerKm = distanceKm !== undefined && Number.isFinite(distanceKm) && distanceKm > 0 ? netSeconds / distanceKm : null;
  return { netSeconds, paceSecPerKm, savedSeconds: startDelaySeconds };
}

// --- czas marszu w górach, reguła Naismitha (trail / ultra) ---------------------------

/** Domyślna prędkość marszu na płaskim w regule Naismitha [km/h]. */
export const NAISMITH_BASE_SPEED_KMH = 5;
/** Ile metrów podejścia dokłada godzinę marszu w regule Naismitha. */
export const NAISMITH_ASCENT_M_PER_HOUR = 600;

export interface NaismithTime {
  /** łączny czas marszu [s] */
  totalSeconds: number;
  /** część czasu na dystans [s] */
  distanceSeconds: number;
  /** część czasu za podejścia [s] */
  ascentSeconds: number;
}

/**
 * Reguła Naismitha (1892): czas marszu = dystans / prędkość (domyślnie 5 km/h) + 1 godzina na każde 600 m podejścia.
 * Przydatna do planowania odcinków, które w biegu górskim przechodzi się szybkim marszem. Szacunek orientacyjny:
 * nie uwzględnia zejść, terenu, ciężaru plecaka, wysokości ani zmęczenia. Własną prędkość marszu [km/h] można podać
 * (0,5–8 km/h); poza zakresem i dla ujemnych wartości zwraca null.
 */
export function naismithTime(distanceKm: number, ascentM: number, speedKmh: number = NAISMITH_BASE_SPEED_KMH): NaismithTime | null {
  if (!Number.isFinite(distanceKm) || distanceKm < 0 || !Number.isFinite(ascentM) || ascentM < 0) return null;
  if (distanceKm === 0 && ascentM === 0) return null;
  if (!Number.isFinite(speedKmh) || speedKmh < 0.5 || speedKmh > 8) return null;
  const distanceSeconds = (distanceKm / speedKmh) * 3600;
  const ascentSeconds = (ascentM / NAISMITH_ASCENT_M_PER_HOUR) * 3600;
  return { totalSeconds: distanceSeconds + ascentSeconds, distanceSeconds, ascentSeconds };
}

// --- ile do życiówki ---------------------------------------------------------------

export interface PbGap {
  /** o ile sekund trzeba poprawić wynik (> 0 = cel szybszy od życiówki) */
  diffSeconds: number;
  /** różnica na każdym kilometrze */
  perKmSeconds: number;
  /** poprawa w % czasu życiówki */
  percent: number;
  currentPaceSecPerKm: number;
  targetPaceSecPerKm: number;
  /** indeks formy (wzór Danielsa–Gilberta) dla życiówki i celu */
  currentIndex: number;
  targetIndex: number;
}

export function pbGap(input: { distanceKm: number; currentSeconds: number; targetSeconds: number }): PbGap | null {
  const { distanceKm, currentSeconds, targetSeconds } = input;
  const currentIndex = fitnessIndex(distanceKm, currentSeconds);
  const targetIndex = fitnessIndex(distanceKm, targetSeconds);
  if (currentIndex === null || targetIndex === null) return null;
  const diffSeconds = currentSeconds - targetSeconds;
  return {
    diffSeconds,
    perKmSeconds: diffSeconds / distanceKm,
    percent: (diffSeconds / currentSeconds) * 100,
    currentPaceSecPerKm: currentSeconds / distanceKm,
    targetPaceSecPerKm: targetSeconds / distanceKm,
    currentIndex,
    targetIndex,
  };
}

// --- tętno --------------------------------------------------------------------

/**
 * Szacunek HRmax wg Tanaki i in. (2001): 208 − 0,7 × wiek. Błąd pojedynczej osoby to ±10 ud./min i więcej —
 * tylko gdy nie ma pomiaru (test, start). Wiek 10–100 lat, inaczej null.
 */
export function estimateHrmax(ageYears: number): number | null {
  if (!(ageYears >= 10 && ageYears <= 100)) return null;
  return Math.round(208 - 0.7 * ageYears);
}

// --- przykłady ------------------------------------------------------------------

/** Przykładowe wyniki na 10 km dla poziomów A/B/C — do temp przykładowych w katalogu (nie dane użytkownika). */
export const EXAMPLE_10K_SECONDS: Record<Level, number> = { A: 60 * 60, B: 50 * 60, C: 40 * 60 };

/** Zakresy wejścia kalkulatora kalorii w biegu. */
export const RUN_KCAL_RANGE = { weightKg: { min: 30, max: 250 }, distanceKm: { min: 0.1, max: 300 } } as const;

/**
 * Szacunek energii wydatkowanej w biegu: masa × dystans × 0,9 kcal/kg/km (ta sama stała co `runCost` w żywieniu,
 * więc wynik zgadza się z dziennikiem). Zwraca null poza `RUN_KCAL_RANGE`. To przybliżenie — nie zalecenie dietetyczne.
 */
export function runKcalEstimate(weightKg: number, distanceKm: number): { kcal: number; kcalPerKm: number } | null {
  const w = RUN_KCAL_RANGE.weightKg;
  const d = RUN_KCAL_RANGE.distanceKm;
  if (!Number.isFinite(weightKg) || !Number.isFinite(distanceKm)) return null;
  if (weightKg < w.min || weightKg > w.max || distanceKm < d.min || distanceKm > d.max) return null;
  const kcal = runCost({ weightKg, distanceKm });
  return { kcal: Math.round(kcal), kcalPerKm: Math.round(kcal / distanceKm) };
}

/** Wiersze tabeli „ile kalorii spala bieg”: masy × dystanse, każda komórka z `runKcalEstimate` (null poza zakresem pomijamy). */
export const RUN_KCAL_TABLE = { weightsKg: [50, 60, 70, 80, 90, 100], distancesKm: [5, 10, 21.1] } as const;

export function runKcalTable(
  weightsKg: readonly number[] = RUN_KCAL_TABLE.weightsKg,
  distancesKm: readonly number[] = RUN_KCAL_TABLE.distancesKm,
): { weightKg: number; kcal: number[] }[] {
  return weightsKg.map((weightKg) => ({
    weightKg,
    kcal: distancesKm.map((d) => runKcalEstimate(weightKg, d)?.kcal ?? NaN),
  }));
}

export interface PaceBandRow extends Split {
  /** długość odcinka w km */
  segmentKm: number;
  /** czas odcinka w s */
  segmentSeconds: number;
  /** tempo na odcinku w s/km */
  paceSecPerKm: number;
}

/**
 * „Opaska tempa”: międzyczasy + tempo na każdym odcinku (równe albo negatywny split o `negativePercent` %).
 * Suma odcinków = `timeSeconds`; ostatni odcinek może być krótszy (meta). Pusta lista przy złym wejściu.
 */
export function paceBand(input: { distanceKm: number; timeSeconds: number; stepKm: number; negativePercent?: number }): PaceBandRow[] {
  const splits = negativeSplits(input.distanceKm, input.timeSeconds, input.stepKm, input.negativePercent ?? 0);
  return splits.map((s, i) => {
    const prev = splits[i - 1];
    const segmentKm = s.distanceKm - (prev?.distanceKm ?? 0);
    const segmentSeconds = s.elapsedSeconds - (prev?.elapsedSeconds ?? 0);
    return { ...s, segmentKm, segmentSeconds, paceSecPerKm: segmentSeconds / segmentKm };
  });
}

export type PaceScenarioId = "goal" | "cautious" | "badDay";

export interface PaceScenarioPoint {
  distanceKm: number;
  /** czas od startu, pełne sekundy */
  elapsedSeconds: number;
  /** czas do wydruku („1:45:03”), ten sam helper co reszta aplikacji */
  label: string;
  /** true dla półmetka */
  isHalf: boolean;
}

export interface PaceScenario {
  id: PaceScenarioId;
  /** czas na mecie, pełne sekundy */
  finishSeconds: number;
  points: PaceScenarioPoint[];
}

/** Zły dzień: tempo +7% od tego km (na krótszych dystansach od 60% trasy). */
export const BAD_DAY_FROM_KM = 25;
export const CAUTIOUS_SLOWDOWN = 0.03;
export const BAD_DAY_SLOWDOWN = 0.07;

/** Allowed spacing of split points on the pace band, km. */
export const PACE_BAND_STEPS_KM = [1, 2, 5] as const;
export type PaceBandStepKm = (typeof PACE_BAND_STEPS_KM)[number];
/** More rows than this would not fit one A4 sheet at 14 pt, so a finer step falls back to 5 km. */
export const PACE_BAND_MAX_POINTS = 25;

/** The spacing actually used: the requested one (default 5 km), or 5 km when unknown or it would give too many rows. */
export function paceBandStepFor(distanceKm: number, requested: number = 5): PaceBandStepKm {
  const step = PACE_BAND_STEPS_KM.find((s) => s === requested) ?? 5;
  return Math.ceil(distanceKm / step) + 1 > PACE_BAND_MAX_POINTS ? 5 : step;
}

const PACE_BAND_MIN_KM = 3;
const PACE_BAND_MAX_KM = 100;

function elapsedAt(km: number, paceSecPerKm: number, breakKm: number | null, slowPace: number): number {
  if (breakKm === null || km <= breakKm) return km * paceSecPerKm;
  return breakKm * paceSecPerKm + (km - breakKm) * slowPace;
}

/**
 * „Tempo na kieszeń”: trzy scenariusze startu z czasami przelotowymi co 5 km, na półmetku i na mecie.
 * - `goal` — równe tempo, meta dokładnie w czasie celu,
 * - `cautious` — całe tempo +3%,
 * - `badDay` — tempo celu, od 25. km (na krótszych: od 60% trasy) +7%.
 * Pusta lista przy złym wejściu (dystans 3–100 km, czas > 0).
 */
export function paceBandScenarios(input: { distanceKm: number; goalSeconds: number; stepKm?: PaceBandStepKm }): PaceScenario[] {
  const { distanceKm, goalSeconds } = input;
  const stepKm = paceBandStepFor(distanceKm, input.stepKm);
  if (!Number.isFinite(distanceKm) || !Number.isFinite(goalSeconds)) return [];
  if (distanceKm < PACE_BAND_MIN_KM || distanceKm > PACE_BAND_MAX_KM || !(goalSeconds > 0)) return [];

  const goalPace = goalSeconds / distanceKm;
  const kms = new Set<number>();
  for (let km = stepKm; km < distanceKm - 1e-9; km += stepKm) kms.add(km);
  kms.add(distanceKm / 2);
  kms.add(distanceKm);
  // półmetek zbyt blisko punktu co 5 km (np. 10 km → 5 km) to ten sam punkt
  const sorted = [...kms].sort((a, b) => a - b).filter((km, i, all) => i === 0 || km - all[i - 1]! > 1e-9);
  const half = distanceKm / 2;

  const build = (id: PaceScenarioId, pace: number, breakKm: number | null, slowPace: number): PaceScenario => {
    const points = sorted.map((km) => {
      const elapsedSeconds = Math.round(elapsedAt(km, pace, breakKm, slowPace));
      return { distanceKm: km, elapsedSeconds, label: formatDuration(elapsedSeconds), isHalf: Math.abs(km - half) < 1e-9 };
    });
    return { id, finishSeconds: points[points.length - 1]!.elapsedSeconds, points };
  };

  const badFrom = distanceKm > BAD_DAY_FROM_KM + 5 ? BAD_DAY_FROM_KM : distanceKm * 0.6;
  return [
    build("goal", goalPace, null, goalPace),
    build("cautious", goalPace * (1 + CAUTIOUS_SLOWDOWN), null, goalPace),
    build("badDay", goalPace, badFrom, goalPace * (1 + BAD_DAY_SLOWDOWN)),
  ];
}

/** Odcinki stadionu, dla których pokazujemy czas przy danym tempie. */
export const TRACK_LAPS_M = [200, 400] as const;

/**
 * Czas pokonania odcinka `lapM` metrów w tempie `paceSecPerKm` (s). Zwraca sekundy (bez zaokrąglania — formatuje
 * `formatDuration`). Błędne wejście (≤ 0, NaN, ∞) → null.
 */
export function lapTimeSeconds(paceSecPerKm: number, lapM: number): number | null {
  if (!Number.isFinite(paceSecPerKm) || !Number.isFinite(lapM) || paceSecPerKm <= 0 || lapM <= 0) return null;
  return (paceSecPerKm * lapM) / 1000;
}

/** Łączny dystans szybkich odcinków zestawu „powtórzenia × odcinek” w km (np. 6 × 400 m → 2,4). Błędne wejście → null. */
export function intervalSetKm(reps: number, segmentM: number): number | null {
  if (!Number.isInteger(reps) || reps <= 0 || !Number.isFinite(segmentM) || segmentM <= 0) return null;
  return (reps * segmentM) / 1000;
}

/** Zakresy kalkulatora okrążeń bieżni. */
export const TRACK_RANGE = { lapM: { min: 50, max: 1000 }, laps: { max: 500 }, distanceKm: { max: 100 } } as const;

/** Ile okrążeń o długości `lapM` (m) mieści dystans `distanceKm`. Błędne wejście (≤ 0, NaN, ∞) → null. */
export function lapsForDistance(distanceKm: number, lapM: number): number | null {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(lapM) || distanceKm <= 0 || lapM <= 0) return null;
  return (distanceKm * 1000) / lapM;
}

/** Dystans (km) po `laps` okrążeniach o długości `lapM` (m). Błędne wejście → null. */
export function distanceForLaps(laps: number, lapM: number): number | null {
  if (!Number.isFinite(laps) || !Number.isFinite(lapM) || laps <= 0 || lapM <= 0) return null;
  return (laps * lapM) / 1000;
}

export interface TrackLapsRow {
  id: "1k" | "3k" | "5k" | "10k" | "hm" | "marathon";
  km: number;
  laps: number;
}

/** Tabela popularnych dystansów w okrążeniach o długości `lapM` (m). Błędna długość → pusta lista. */
export function trackLapsTable(lapM: number): TrackLapsRow[] {
  const items = [
    { id: "1k", km: 1 },
    { id: "3k", km: 3 },
    { id: "5k", km: 5 },
    { id: "10k", km: 10 },
    { id: "hm", km: DISTANCE_KM.hm },
    { id: "marathon", km: DISTANCE_KM.marathon },
  ] as const;
  const rows: TrackLapsRow[] = [];
  for (const { id, km } of items) {
    const laps = lapsForDistance(km, lapM);
    if (laps === null) return [];
    rows.push({ id, km, laps });
  }
  return rows;
}
/** Zakresy kalkulatora kadencji i długości kroku. */
export const CADENCE_RANGE = { spm: { min: 100, max: 260 }, stepM: { min: 0.3, max: 3 } } as const;

/**
 * Długość kroku (m) z tempa (s/km) i kadencji (kroków/min; liczymy oba stopy, jak zegarek).
 * Prędkość [m/min] = 60000 ÷ tempo [s/km]. Błędne wejście (≤ 0, NaN, ∞) → null.
 */
export function stepLengthM(paceSecPerKm: number, cadenceSpm: number): number | null {
  if (!Number.isFinite(paceSecPerKm) || !Number.isFinite(cadenceSpm) || paceSecPerKm <= 0 || cadenceSpm <= 0) return null;
  return 60000 / paceSecPerKm / cadenceSpm;
}

/** Kadencja (kroków/min) z tempa (s/km) i długości kroku (m). Błędne wejście → null. */
export function cadenceFromStep(paceSecPerKm: number, stepM: number): number | null {
  if (!Number.isFinite(paceSecPerKm) || !Number.isFinite(stepM) || paceSecPerKm <= 0 || stepM <= 0) return null;
  return 60000 / paceSecPerKm / stepM;
}

/** Kroki na kilometr przy danej długości kroku (m). Błędne wejście → null. */
export function stepsPerKm(stepM: number): number | null {
  if (!Number.isFinite(stepM) || stepM <= 0) return null;
  return 1000 / stepM;
}

export interface StepsOnDistance {
  id: "5k" | "10k" | "hm" | "marathon";
  steps: number;
}

/** Ile kroków (obie stopy) to 5 km, 10 km, półmaraton i maraton przy danej długości kroku (m). Błędne wejście → pusta lista. */
export function stepsOnDistances(stepM: number): StepsOnDistance[] {
  if (!Number.isFinite(stepM) || stepM <= 0) return [];
  return (["5k", "10k", "hm", "marathon"] as const).map((id) => ({ id, steps: (DISTANCE_KM[id] * 1000) / stepM }));
}

export interface CadenceRow {
  cadenceSpm: number;
  stepM: number;
}

/**
 * Tabela: długość kroku przy tym samym tempie dla kadencji `from`…`to` co `step` kroków/min.
 * Pokazuje, jak (nie)duża zmiana kadencji zmienia krok. Błędne wejście → pusta lista.
 */
export function cadenceTable(paceSecPerKm: number, from = 150, to = 190, step = 10): CadenceRow[] {
  if (![from, to, step].every(Number.isFinite) || step <= 0 || to < from || (to - from) / step > 1000) return [];
  const rows: CadenceRow[] = [];
  for (let c = from; c <= to + 1e-9; c += step) {
    const stepM = stepLengthM(paceSecPerKm, c);
    if (stepM === null) return [];
    rows.push({ cadenceSpm: c, stepM });
  }
  return rows;
}

/** Odcinek treningu: dystans (km) i czas (s). */
export interface SegmentInput {
  distanceKm: number;
  timeSeconds: number;
}

export interface CombinedSegments {
  distanceKm: number;
  timeSeconds: number;
  paceSecPerKm: number;
  speedKmh: number;
}

export const MAX_SEGMENTS = 20;

/**
 * Łączy odcinki (np. rozgrzewka, interwały, schłodzenie) w jedno średnie tempo: suma czasu ÷ suma dystansu
 * (średnia ważona dystansem, nie średnia z temp). Pusta lista, więcej niż `MAX_SEGMENTS` odcinków albo błędny
 * odcinek (≤ 0, NaN, ∞) → null.
 */
export function combineSegments(segments: readonly SegmentInput[]): CombinedSegments | null {
  if (segments.length === 0 || segments.length > MAX_SEGMENTS) return null;
  let distanceKm = 0;
  let timeSeconds = 0;
  for (const s of segments) {
    if (!Number.isFinite(s.distanceKm) || !Number.isFinite(s.timeSeconds) || s.distanceKm <= 0 || s.timeSeconds <= 0) return null;
    distanceKm += s.distanceKm;
    timeSeconds += s.timeSeconds;
  }
  const paceSecPerKm = timeSeconds / distanceKm;
  return { distanceKm, timeSeconds, paceSecPerKm, speedKmh: 3600 / paceSecPerKm };
}

export interface TargetPaceRow {
  /** czas docelowy na dystansie, s */
  timeSeconds: number;
  paceSecPerKm: number;
  speedKmh: number;
}

/**
 * Tabela „czas celu → średnie tempo” dla stałego dystansu (np. 5 km w 20:00, 25:00 …).
 * Tempo = czas ÷ dystans (jak `solvePaceTimeDistance`); błędny dystans lub czas ≤ 0 pomija wiersz.
 */
export function targetPaceTable(distanceKm: number, targetSeconds: readonly number[]): TargetPaceRow[] {
  const rows: TargetPaceRow[] = [];
  for (const timeSeconds of targetSeconds) {
    const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm, timeSeconds });
    if (r) rows.push({ timeSeconds, paceSecPerKm: r.paceSecPerKm, speedKmh: r.speedKmh });
  }
  return rows;
}

export interface PaceBandCompareRow {
  distanceKm: number;
  isHalf: boolean;
  /** elapsed seconds at this point for the first (A) and second (B) goal */
  elapsedA: number;
  elapsedB: number;
  /** B − A at this point, whole seconds (positive = B is slower) */
  diffSeconds: number;
  /** difference of the segment since the previous point (B − A), whole seconds */
  segmentDiffSeconds: number;
  /** tempo difference on that segment, B − A, s/km (rounded to whole seconds) */
  segmentPaceDiffSecPerKm: number;
}

export interface PaceBandComparison {
  finishA: number;
  finishB: number;
  /** finish difference B − A, whole seconds */
  finishDiffSeconds: number;
  /** true when both goals are the same time */
  equal: boolean;
  rows: PaceBandCompareRow[];
}

/**
 * Two even-pace goal times for one distance side by side: split points every 5 km, at halfway and at the finish,
 * with the gap at each point and per segment. Empty/null on bad input (same limits as `paceBandScenarios`).
 */
export function comparePaceBands(input: { distanceKm: number; goalSecondsA: number; goalSecondsB: number; stepKm?: PaceBandStepKm }): PaceBandComparison | null {
  const a = paceBandScenarios({ distanceKm: input.distanceKm, goalSeconds: input.goalSecondsA, stepKm: input.stepKm })[0];
  const b = paceBandScenarios({ distanceKm: input.distanceKm, goalSeconds: input.goalSecondsB, stepKm: input.stepKm })[0];
  if (!a || !b) return null;
  const rows = a.points.map((pa, i): PaceBandCompareRow => {
    const pb = b.points[i]!;
    const prevA = a.points[i - 1];
    const prevB = b.points[i - 1];
    const segmentKm = pa.distanceKm - (prevA?.distanceKm ?? 0);
    const segmentDiffSeconds = pb.elapsedSeconds - (prevB?.elapsedSeconds ?? 0) - (pa.elapsedSeconds - (prevA?.elapsedSeconds ?? 0));
    return {
      distanceKm: pa.distanceKm,
      isHalf: pa.isHalf,
      elapsedA: pa.elapsedSeconds,
      elapsedB: pb.elapsedSeconds,
      diffSeconds: pb.elapsedSeconds - pa.elapsedSeconds,
      segmentDiffSeconds,
      segmentPaceDiffSecPerKm: Math.round(segmentDiffSeconds / segmentKm),
    };
  });
  return { finishA: a.finishSeconds, finishB: b.finishSeconds, finishDiffSeconds: b.finishSeconds - a.finishSeconds, equal: a.finishSeconds === b.finishSeconds, rows };
}
