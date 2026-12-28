// Tydzień planu w aplikacji: zapis km pracy w polu „intensywność”, szacunek pracy dla dnia edytowanego ręcznie,
// limit tętna dnia ze stref, naruszenia reguł dla zapisanego tygodnia i plan vs wykonanie.

import { type Level, getUnit } from "./catalog";
import { addDays, startOfWeek } from "./calendar";
import { WORK_SPECS } from "./generator";
import type { HrZone } from "./zones";
import { type PaceZone, PACE_ZONES, zonePace } from "./paces";
import { type PlanPaces, parsePlanPaces } from "./plan-paces";
import { type Violation, type WeekKind, scaleReps, validateBlock } from "./rules";
import { formatDuration, formatPace } from "./time";
import { round1 } from "./round";
import { formatDecimalTrim } from "./calculators";

export type WorkKm = Partial<Record<PaceZone, number>>;

const fmtKm = (km: number) => formatDecimalTrim(round1(km), 1);

/** "Q 8 km · R 0,6 km" — czytelne dla człowieka i odczytywalne przez parseWorkKm. */
export function formatWorkKm(work: WorkKm): string {
  return PACE_ZONES.filter((z) => (work[z] ?? 0) > 0)
    .map((z) => `${z} ${fmtKm(work[z]!)} km`)
    .join(" · ");
}

export function parseWorkKm(text: string | null | undefined): WorkKm {
  const work: WorkKm = {};
  if (!text) return work;
  for (const m of text.matchAll(/\b(E|L|Z2|Q|THM|T10K|T5K|I|R) (\d+(?:[.,]\d+)?) km/g)) {
    const zone = m[1] as PaceZone;
    work[zone] = (work[zone] ?? 0) + Number(m[2]!.replace(",", "."));
  }
  return work;
}

/**
 * Szacunek km pracy dla dnia ustawionego ręcznie (jednostka + km dnia): powtórzenia wg poziomu,
 * ale nie więcej, niż mieści się w km dnia po rozgrzewce i schłodzeniu (2 + 2 km).
 */
export function estimateWorkKm(unitCode: string | null | undefined, distanceKm: number, level: Level, t10k = 300): WorkKm {
  if (!unitCode) return {};
  const spec = WORK_SPECS[unitCode];
  if (!spec || spec.zone === null) return {};
  const zone = spec.zone;
  const pace = zonePace(t10k, zone);
  const rk = spec.km ?? ((spec.min ?? 0) * 60) / ((pace.fast + pace.slow) / 2);
  const isStrides = unitCode === "E5" || unitCode === "K1" || unitCode === "K10";
  const room = isStrides ? Number.POSITIVE_INFINITY : Math.max(0, distanceKm - 4);
  let reps = isStrides ? spec.reps : scaleReps(spec.reps, level);
  while (reps > 0 && reps * rk + (spec.jogKm ?? 0) * (reps - 1) > room + 1e-9) reps -= 1;
  return reps > 0 ? { [zone]: round1(reps * rk) } : {};
}

/** Główna strefa jednostki (do limitu tętna): praca akcentu albo E/L dla spokojnych biegów. */
export function unitMainZone(unitCode: string | null | undefined): PaceZone | null {
  if (!unitCode) return null;
  const spec = WORK_SPECS[unitCode];
  const unit = getUnit(unitCode);
  if (!unit) return null;
  if (unit.category === "D") return "L";
  if (unit.category === "E") return "E";
  if (spec?.zone && spec.zone !== "R") return spec.zone;
  return unit.paceZones.find((z) => z !== "R") ?? null;
}

/** Limit tętna dnia: górna granica strefy głównej (null, gdy strefa bez górnej granicy lub brak stref). Długi bieg z odcinkami w tempie nie ma jednego limitu. */
export function dayHrLimit(unitCode: string | null | undefined, zones: HrZone[] | null | undefined, intensity?: string | null): number | null {
  if (isFittedDay(intensity) && getUnit(unitCode ?? "")?.insert) return null;
  const zone = unitMainZone(unitCode);
  if (!zone || zone === "R" || !zones) return null;
  return zones.find((z) => z.code === zone)?.max ?? null;
}

/**
 * Szacowany czas treningu w sekundach: km pracy po środku widełek tempa swojej strefy, reszta dystansu
 * (rozgrzewka, trucht, schłodzenie) w tempie spokojnym — E, a dla długiego wybiegania L.
 * null = brak T10K w profilu albo brak dystansu (wtedy nie zgadujemy). `paces` = tempa zapisane przy dniu; mają pierwszeństwo.
 */
export function estimateDayDurationS(
  distanceKm: number,
  work: WorkKm,
  t10k: number | null | undefined,
  unitCode?: string | null,
  paces?: PlanPaces | null,
): number | null {
  const base = t10k && t10k > 0 ? t10k : null;
  const easy = paces?.L ?? paces?.E;
  if ((base === null && !easy) || !(distanceKm > 0)) return null;
  const mid = (zone: PaceZone) => {
    const pace = paces?.[zone] ?? ((zone === "E" || zone === "L") && easy ? easy : base !== null ? zonePace(base, zone) : easy!);
    return (pace.fast + pace.slow) / 2;
  };
  let workKm = 0;
  let workS = 0;
  for (const zone of PACE_ZONES) {
    const km = work[zone] ?? 0;
    if (km > 0) {
      workKm += km;
      workS += km * mid(zone);
    }
  }
  const easyKm = Math.max(0, distanceKm - workKm);
  return Math.round(workS + easyKm * mid(unitMainZone(unitCode) === "L" ? "L" : "E"));
}

// --- tydzień zapisany w planie ------------------------------------------------------------

export interface StoredPlanDay {
  date: string;
  unit?: string | null;
  distanceKm: number;
  work: WorkKm;
  kind: "run" | "race";
  /** faza z planu (R = tydzień regeneracyjny, T = taper) */
  phase?: "B" | "B+" | "S" | "T" | "R" | null;
  /** from a level-based plan (`isFittedDay`): its sessions were sized for this runner, not for level A, B or C */
  fitted?: boolean;
}

/** Was the day made by the level-based plan? Such days keep their own paces in the `intensity` text. */
export const isFittedDay = (intensity: string | null | undefined): boolean => parsePlanPaces(intensity) !== null;

function weekKindOf(days: StoredPlanDay[]): WeekKind {
  if (days.some((d) => d.kind === "race")) return "race";
  if (days.some((d) => d.phase === "T")) return "taper";
  if (days.length > 0 && days.every((d) => d.phase === "R")) return "recovery";
  return "build";
}

const toSession = (d: StoredPlanDay) =>
  d.kind === "race"
    ? { date: d.date, distanceKm: d.distanceKm, quality: false, long: false }
    : { date: d.date, ...(d.unit ? { unit: d.unit } : {}), distanceKm: d.distanceKm, workKm: d.work, ...(d.fitted ? { fitted: true } : {}) };

/** Race-specific phase of a stored week (it allows a bit more race pace): "S" or "T" when any of its days is in it. */
const weekPhaseOf = (days: StoredPlanDay[]) => (["S", "T"] as const).find((p) => days.some((d) => d.phase === p));

function toWeek(days: StoredPlanDay[]) {
  const phase = weekPhaseOf(days);
  return { kind: weekKindOf(days), ...(phase ? { phase } : {}), sessions: days.map(toSession) };
}

/**
 * Naruszenia reguł dla tygodnia z planu, z uwzględnieniem poprzedniego tygodnia
 * (skok objętości, ta sama jednostka dwa tygodnie z rzędu).
 */
export function planWeekViolations(current: StoredPlanDay[], previous: StoredPlanDay[] = [], level?: Level): Violation[] {
  if (current.length === 0) return [];
  const weeks = [
    ...(previous.length > 0 ? [toWeek(previous)] : []),
    toWeek(current),
  ];
  const n = weeks.length;
  return validateBlock(weeks, level ? { level } : {}).filter((v) => v.week === n && v.code !== "SPECIFIC_TOO_MANY");
}

/**
 * Usual km a week from the journal: the mean of the last four full weeks (Monday to Sunday), counted from the first of
 * them with a run. Null with fewer than two such weeks: too little to say what is usual.
 */
export function usualWeeklyKm(done: readonly { date: string; distanceKm: number }[], today: string): number | null {
  const monday = startOfWeek(today);
  const weeks = [4, 3, 2, 1].map((back) => {
    const from = addDays(monday, -7 * back);
    const to = addDays(from, 6);
    return done.filter((d) => d.date >= from && d.date <= to).reduce((s, d) => s + d.distanceKm, 0);
  });
  const first = weeks.findIndex((km) => km > 0);
  if (first < 0 || first > 2) return null;
  const counted = weeks.slice(first);
  return Math.round(counted.reduce((s, km) => s + km, 0) / counted.length);
}

export interface WeekNumbers {
  plannedKm: number;
  doneKm: number;
  sessions: number;
  doneSessions: number;
  quality: number;
  longKm: number;
}

/** Tydzień w liczbach: plan (bez pominiętych) vs wykonanie z dziennika. */
export function weekNumbers(
  days: { date: string; distanceKm: number; unit?: string | null; kind: "run" | "race"; status: "planned" | "done" | "changed" | "skipped" }[],
  done: { date: string; distanceKm: number }[],
): WeekNumbers {
  const active = days.filter((d) => d.status !== "skipped");
  const quality = active.filter((d) => {
    const u = d.unit ? getUnit(d.unit) : undefined;
    // hill repeats are a hard session too, although the catalog lists them with the hills
    return (u?.quality === true && !u.long) || u?.code === "G2";
  }).length;
  const longKm = Math.max(0, ...active.filter((d) => (d.unit ? getUnit(d.unit)?.long : false)).map((d) => d.distanceKm));
  const doneDates = new Set(done.map((d) => d.date));
  return {
    plannedKm: round1(active.reduce((s, d) => s + d.distanceKm, 0)),
    doneKm: round1(done.reduce((s, d) => s + d.distanceKm, 0)),
    sessions: active.length,
    doneSessions: active.filter((d) => d.status === "done" || d.status === "changed" || doneDates.has(d.date)).length,
    quality,
    longKm,
  };
}

// --- wyświetlanie liczb (zaokrąglanie przez time.ts) ------------------------------------

/** km z przecinkiem: 14 → "14", 14.25 → "14,3". */
export function formatKm(km: number, decimals = 1): string {
  const f = 10 ** decimals;
  return formatDecimalTrim(km, decimals);
}

/** Przedział czasu "41:39–41:53"; jeden czas, gdy końce równe po zaokrągleniu. */
export function formatTimeRange(range: { fast: number; slow: number }): string {
  const a = formatDuration(range.fast);
  const b = formatDuration(range.slow);
  return a === b ? a : `${a}–${b}`;
}

/** Przedział tempa "4:05–4:12" (szybszy koniec pierwszy); jedno tempo, gdy końce równe po zaokrągleniu. */
export function formatPaceRange(range: { fast: number; slow: number }): string {
  const a = formatPace(range.fast);
  const b = formatPace(range.slow);
  return a === b ? a : `${a}–${b}`;
}
