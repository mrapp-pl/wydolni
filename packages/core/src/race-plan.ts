// Start: prognoza z wyniku bazowego (z kalibracją po wcześniejszych startach), plan tempa na trasie
// (km | tempo | czas łączny, na środek przedziału, limit km 1) i propozycja nowych temp po wyniku.
// Czasy w sekundach, tempa w s/km — formatowanie tylko przez time.ts.

import { DISTANCE_KM, t10kFromResult, type T10kSource } from "./paces";
import {
  type Calibration,
  type CalibrationEntry,
  type RacePrediction,
  type TimeRange,
  applyCalibration,
  calibratePredictions,
  courseCorrection,
  predictFromFormula,
  predictRace,
} from "./predict";
import { raceKind, type RaceKind } from "./generator";
import { courseSegments, type CourseProfile, type CourseSegment, type Terrain } from "./course";
import { ANY_RACE_SLOWEST_PACE, raceTimeFor } from "./plan-levels";
import { round1 } from "./round";

/** Wynik, od którego liczymy prognozy (start albo test). */
export interface RaceBasis {
  distanceKm: number;
  timeS: number;
}

/** Wynik bazowy z profilu (ten sam kształt co źródło T10K). */
export function basisFromSource(source: T10kSource): RaceBasis | null {
  switch (source.kind) {
    case "5k":
      return source.timeSeconds > 0 ? { distanceKm: DISTANCE_KM["5k"], timeS: source.timeSeconds } : null;
    case "10k":
      return source.timeSeconds > 0 ? { distanceKm: DISTANCE_KM["10k"], timeS: source.timeSeconds } : null;
    case "hm":
      return source.timeSeconds > 0 ? { distanceKm: DISTANCE_KM.hm, timeS: source.timeSeconds } : null;
    case "test30":
      return source.distanceKm > 0 ? { distanceKm: source.distanceKm, timeS: 30 * 60 } : null;
  }
}

/** Kalibracja włącza się od tylu startów z prognozą i wynikiem. */
export const MIN_CALIBRATION_RACES = 2;

export interface RacePredictionResult {
  /** przedział po kalibracji i korekcie trasy */
  range: TimeRange;
  /** środek przedziału — cel planu tempa */
  targetS: number;
  raw: RacePrediction;
  calibration: Calibration | null;
  calibrated: boolean;
  /** korekta za przewyższenie (s) */
  courseS: number;
}

/**
 * Prognoza na dystans startu: Riegel + wzór Danielsa–Gilberta z wyniku bazowego,
 * przesunięta o medianę (wynik / prognoza) z poprzednich startów, gdy jest ich ≥ 2,
 * i o koszt przewyższenia trasy.
 */
export function racePrediction(input: {
  basis: RaceBasis;
  distanceKm: number;
  history?: CalibrationEntry[];
  elevationGainM?: number;
  /** spadki trasy (m); domyślnie = przewyższenie (pętla) */
  elevationLossM?: number;
}): RacePredictionResult | null {
  const raw = predictRace(input.basis.timeS, input.basis.distanceKm, input.distanceKm);
  if (!raw) return null;
  const calibration = calibratePredictions(input.history ?? []);
  const calibrated = calibration !== null && calibration.count >= MIN_CALIBRATION_RACES;
  let range = calibrated ? applyCalibration(raw.range, calibration.factor) : raw.range;
  let courseS = 0;
  if (input.elevationGainM && input.elevationGainM > 0) {
    const mid = (range.fast + range.slow) / 2;
    courseS = courseCorrection({
      elevationGainM: input.elevationGainM,
      ...(input.elevationLossM !== undefined ? { elevationLossM: input.elevationLossM } : {}),
      paceSecPerKm: mid / input.distanceKm,
    });
    range = { fast: range.fast + courseS, slow: range.slow + courseS };
  }
  return { range, targetS: (range.fast + range.slow) / 2, raw, calibration, calibrated, courseS };
}

// --- plan tempa ---------------------------------------------------------------------

export interface PacingRow {
  /** znacznik: 1, 2, … i ostatni (np. 21,1) */
  marker: number;
  segmentKm: number;
  paceSecPerKm: number;
  /** czas łączny na znaczniku */
  cumulativeS: number;
  /** teren odcinka (gdy znamy profil trasy) */
  terrain?: Terrain;
  gainM?: number;
  lossM?: number;
  gradePct?: number;
  /** podpowiedź: podbieg na wysiłek, zbieg bez hamowania */
  cue?: "effort" | "downhill";
}

export interface PacingPlan {
  targetS: number;
  /** tempo średnie (czas / dystans) */
  paceSecPerKm: number;
  /** tempo na płaskim przy tym samym wysiłku (różne od średniego tylko z profilem trasy) */
  effortPaceSecPerKm: number;
  /** plan uwzględnia teren km po km */
  byEffort: boolean;
  /** km 1 nie szybciej niż to tempo (alert w zegarku) */
  firstKmLimit: number;
  /** limit tętna w pierwszej części biegu (gdy znane HRmax) */
  hrLimit: { bpm: number; untilKm: number } | null;
  rows: PacingRow[];
}

/** Limit tętna w pierwszej części startu jako % HRmax i do którego km (195+ tylko na końcówkę). */
export const FIRST_HALF_HR: Record<RaceKind, { pctHrmax: number; untilKm: (distanceKm: number) => number }> = {
  "5k": { pctHrmax: 0.96, untilKm: () => 2 },
  "10k": { pctHrmax: 0.95, untilKm: (d) => Math.floor(d / 2) },
  hm: { pctHrmax: 0.925, untilKm: () => 10 },
  marathon: { pctHrmax: 0.9, untilKm: () => 21 },
};

/**
 * Plan tempa na środek przedziału prognozy (albo czas docelowy). Bez profilu trasy — równe tempo.
 * Z odcinkami trasy (`courseSegments`, co 1 km) — równy wysiłek: czas odcinka proporcjonalny do jego
 * kosztu terenu, więc podbieg jest wolniejszy, zbieg szybszy, a suma = czas docelowy.
 * Km 1 ma twardy limit: nie szybciej niż tempo średnie, także z górki (najczęstszy błąd: przepalony
 * pierwszy km) — zapas rozkładamy na resztę trasy.
 */
export function pacingPlan(input: {
  distanceKm: number;
  targetS?: number;
  range?: TimeRange;
  hrmax?: number;
  segments?: readonly CourseSegment[];
}): PacingPlan | null {
  const { distanceKm } = input;
  const targetS = input.targetS ?? (input.range ? (input.range.fast + input.range.slow) / 2 : undefined);
  if (!(distanceKm > 0) || targetS === undefined || !(targetS > 0)) return null;
  const pace = targetS / distanceKm;

  // znaczniki: pełne km i reszta na mecie
  const lengths: number[] = [];
  const full = Math.floor(distanceKm + 1e-9);
  for (let km = 1; km <= full; km++) lengths.push(1);
  const rest = Math.round((distanceKm - full) * 10000) / 10000;
  if (rest > 0.001) lengths.push(rest);

  const segs = input.segments && input.segments.length === lengths.length ? input.segments : null;
  const weights = lengths.map((len, i) => len * (segs ? segs[i]!.effortFactor : 1));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const times = weights.map((w) => (targetS * w) / totalW);
  if (segs && times.length > 1 && times[0]! / lengths[0]! < pace) {
    // km 1 z górki: tempo średnie, różnicę oddają pozostałe odcinki proporcjonalnie do kosztu
    times[0] = pace * lengths[0]!;
    const restW = totalW - weights[0]!;
    for (let i = 1; i < times.length; i++) times[i] = ((targetS - times[0]) * weights[i]!) / restW;
  }

  const rows: PacingRow[] = [];
  let cumulative = 0;
  let marker = 0;
  for (let i = 0; i < lengths.length; i++) {
    const len = lengths[i]!;
    marker += len;
    cumulative += times[i]!;
    const row: PacingRow = {
      marker: i === lengths.length - 1 ? round1(distanceKm) : Math.round(marker * 10000) / 10000,
      segmentKm: len,
      paceSecPerKm: times[i]! / len,
      cumulativeS: i === lengths.length - 1 ? targetS : cumulative,
    };
    const seg = segs?.[i];
    if (seg) {
      row.terrain = seg.terrain;
      row.gainM = seg.gainM;
      row.lossM = seg.lossM;
      row.gradePct = seg.gradePct;
      if (seg.terrain === "up" || seg.terrain === "rolling") row.cue = "effort";
      else if (seg.terrain === "down") row.cue = "downhill";
    }
    rows.push(row);
  }
  const hr = FIRST_HALF_HR[raceKind(distanceKm)];
  const hrLimit =
    input.hrmax && input.hrmax > 0 ? { bpm: Math.round(input.hrmax * hr.pctHrmax), untilKm: hr.untilKm(distanceKm) } : null;
  return {
    targetS,
    paceSecPerKm: pace,
    effortPaceSecPerKm: targetS / totalW,
    byEffort: segs !== null,
    firstKmLimit: Math.max(pace, rows[0]!.paceSecPerKm),
    hrLimit,
    rows,
  };
}

export type SplitPolicy = "even-effort" | "bank" | "negative-split";

/** Przesunięcie tempa w pierwszej połowie (s/km): „bank” szybciej, negative split wolniej; druga połowa oddaje sumę. */
export const SPLIT_POLICY_SHIFT_S = 2.5;

/**
 * Plan km po km z równym wysiłkiem na profilu trasy (Minetti 2002 przez `courseSegments`), suma = czas docelowy.
 * `bank`: pierwsza połowa o 2,5 s/km szybciej, `negative-split`: wolniej — druga połowa kompensuje, suma bez zmian.
 */
export function effortPacingPlan(
  profile: CourseProfile,
  targetS: number,
  splitPolicy: SplitPolicy = "even-effort",
  extra: { hrmax?: number } = {},
): PacingPlan | null {
  if (!(profile.distanceM > 0)) return null;
  const distanceKm = profile.distanceM / 1000;
  const plan = pacingPlan({ distanceKm, targetS, segments: courseSegments(profile, 1000), hrmax: extra.hrmax });
  if (!plan || splitPolicy === "even-effort" || plan.rows.length < 2) return plan;

  const sign = splitPolicy === "bank" ? -1 : 1;
  const rows = plan.rows;
  const half = distanceKm / 2;
  const times = rows.map((r, i) => r.cumulativeS - (i > 0 ? rows[i - 1]!.cumulativeS : 0));
  const inFirst = rows.map((r) => r.marker - r.segmentKm / 2 <= half);
  const firstKm = rows.reduce((a, r, i) => a + (inFirst[i] ? r.segmentKm : 0), 0);
  const secondKm = distanceKm - firstKm;
  if (!(firstKm > 0) || !(secondKm > 0)) return plan;
  // km 1 nie schodzi poniżej tempa średniego (limit z pacingPlan) — „bank” zaczyna od km 2
  const delta = sign * SPLIT_POLICY_SHIFT_S;
  const adjustable = rows.map((r, i) => inFirst[i] && !(sign < 0 && i === 0));
  const adjKm = rows.reduce((a, r, i) => a + (adjustable[i] ? r.segmentKm : 0), 0);
  if (!(adjKm > 0)) return plan;
  const total = delta * adjKm;
  const out = rows.map((r, i) => {
    let t = times[i]!;
    if (adjustable[i]) t += delta * r.segmentKm;
    else if (!inFirst[i]) t -= (total * r.segmentKm) / secondKm;
    return t;
  });
  let cum = 0;
  const newRows = rows.map((r, i) => {
    cum += out[i]!;
    return {
      ...r,
      paceSecPerKm: out[i]! / r.segmentKm,
      cumulativeS: i === rows.length - 1 ? targetS : cum,
    };
  });
  return { ...plan, rows: newRows, firstKmLimit: Math.max(plan.paceSecPerKm, newRows[0]!.paceSecPerKm) };
}

// --- po starcie -----------------------------------------------------------------------

/** T10K z wyniku na dowolnym dystansie: 5K/10K/HM wg współczynników, inne przez wzór na 10 km. */
export function t10kFromRace(distanceKm: number, timeS: number): number | null {
  if (!(distanceKm > 0) || !(timeS > 0)) return null;
  if (Math.abs(distanceKm - DISTANCE_KM["5k"]) < 0.05) return t10kFromResult({ kind: "5k", timeSeconds: timeS });
  if (Math.abs(distanceKm - DISTANCE_KM["10k"]) < 0.05) return t10kFromResult({ kind: "10k", timeSeconds: timeS });
  if (Math.abs(distanceKm - DISTANCE_KM.hm) < 0.1) return t10kFromResult({ kind: "hm", timeSeconds: timeS });
  const tenK = predictFromFormula(timeS, distanceKm, DISTANCE_KM["10k"]);
  return tenK === null ? null : tenK / DISTANCE_KM["10k"];
}

export interface ZoneProposal {
  t10k: number;
  previousT10k: number | null;
  /** zmiana tempa T10K (s/km); ujemna = szybciej */
  deltaSecPerKm: number | null;
}

/** Propozycja nowych temp po wyniku startu (zapis tylko po akceptacji użytkownika). */
export function proposeZonesFromRace(input: { distanceKm: number; timeS: number; currentT10k?: number | null }): ZoneProposal | null {
  // A time that cannot be right for the distance (1 min 45 s for a half marathon) must never set the paces.
  if (raceTimeFor(input.distanceKm, input.timeS, ANY_RACE_SLOWEST_PACE) !== input.timeS) return null;
  const t10k = t10kFromRace(input.distanceKm, input.timeS);
  if (t10k === null) return null;
  const prev = input.currentT10k && input.currentT10k > 0 ? input.currentT10k : null;
  return { t10k, previousT10k: prev, deltaSecPerKm: prev === null ? null : t10k - prev };
}

/** Czy wynik zmieścił się w prognozie. */
export function resultVsPrediction(range: TimeRange, actualS: number): "within" | "faster" | "slower" {
  if (actualS < range.fast) return "faster";
  if (actualS > range.slow) return "slower";
  return "within";
}
