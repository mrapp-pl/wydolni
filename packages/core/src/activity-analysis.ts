// Analiza aktywności z SUROWYCH strumieni (nie z okrążeń): auto-pauza i ręczne „lap” przesuwają granice
// okrążeń, więc przerwy, dryf i splity wyznaczamy z czasu, dystansu i tętna próbek. Wyjątek: odcinki treningu,
// którego strukturę zapisał zegarek (kroki treningu albo przycisk) — patrz ./lap-intervals.
// Interwały mierzymy na zegarze ściennym — przerwa trwa tyle, ile naprawdę trwała, także gdy zegarek pauzował.

import { prepareSamples, type ActivityLap, type ActivitySample, type PreparedSample } from "./activity-model";
import { indoorDistancesUsable, lapStructure, type LapBlock } from "./lap-intervals";
import { mean } from "./stats";
import { hrBands, type HrZoneSet } from "./zones";

// ── Splity ───────────────────────────────────────────────────────────────────

export interface Split {
  /** numer splitu od 1 */
  index: number;
  distanceM: number;
  /** czas ruchu w splicie, s */
  durationS: number;
  paceSPerKm: number;
  avgHr: number | null;
  /** zmiana wysokości (koniec − początek), m */
  elevationDeltaM: number | null;
  /** ostatni, niepełny split */
  partial: boolean;
}

function interpolate(a: number, b: number, f: number) {
  return a + (b - a) * f;
}

/** Splity co `splitM` metrów (domyślnie 1 km) po czasie ruchu; ostatni niepełny, jeśli ma ≥ `minPartialM` (100 m). */
export function splits(samples: readonly ActivitySample[], splitM = 1000, minPartialM = 100): Split[] {
  const p = prepareSamples(samples);
  const result: Split[] = [];
  if (p.length < 2 || splitM <= 0) return result;
  let boundary = splitM;
  let startMt = 0;
  let startD = 0;
  let startEle = p[0]!.ele;
  let hrSum = 0;
  let hrWeight = 0;

  const close = (endMt: number, endD: number, endEle: number | undefined, partial: boolean) => {
    const distanceM = endD - startD;
    const durationS = endMt - startMt;
    result.push({
      index: result.length + 1,
      distanceM,
      durationS,
      paceSPerKm: distanceM > 0 ? durationS / (distanceM / 1000) : 0,
      avgHr: hrWeight > 0 ? hrSum / hrWeight : null,
      elevationDeltaM: endEle !== undefined && startEle !== undefined ? endEle - startEle : null,
      partial,
    });
    startMt = endMt;
    startD = endD;
    startEle = endEle;
    hrSum = 0;
    hrWeight = 0;
  };

  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!;
    const b = p[i]!;
    // Odcinek może przeciąć kilka granic (rzadki zapis) — dzielimy go proporcjonalnie.
    while (b.d >= boundary && b.d > a.d) {
      const f = (boundary - a.d) / (b.d - a.d);
      const mt = interpolate(a.mt, b.mt, f);
      if (b.hr !== undefined && b.moving) {
        hrSum += b.hr * (mt - Math.max(a.mt, startMt));
        hrWeight += mt - Math.max(a.mt, startMt);
      }
      const ele = a.ele !== undefined && b.ele !== undefined ? interpolate(a.ele, b.ele, f) : (b.ele ?? a.ele);
      close(mt, boundary, ele, false);
      boundary += splitM;
    }
    if (b.hr !== undefined && b.moving) {
      const w = b.mt - Math.max(a.mt, startMt);
      if (w > 0) {
        hrSum += b.hr * w;
        hrWeight += w;
      }
    }
  }
  const last = p[p.length - 1]!;
  if (last.d - startD >= Math.max(1, minPartialM)) close(last.mt, last.d, last.ele, true);
  return result;
}

// ── Strumień do wykresu ──────────────────────────────────────────────────────

export interface ChartPoint {
  /** dystans, km */
  km: number;
  /** czas ruchu, s */
  mt: number;
  /** tempo wygładzone, s/km (null na postoju) */
  pace: number | null;
  hr: number | null;
  ele: number | null;
}

/**
 * Punkty do wykresu tempa, tętna i wysokości po dystansie: tempo wygładzone oknem `windowS` sekund ruchu,
 * najwyżej `maxPoints` punktów (równo rozłożonych).
 */
export function chartSeries(samples: readonly ActivitySample[], options: { windowS?: number; maxPoints?: number } = {}): ChartPoint[] {
  const windowS = options.windowS ?? 30;
  const maxPoints = options.maxPoints ?? 400;
  const p = prepareSamples(samples);
  if (p.length < 2) return [];
  const points: ChartPoint[] = [];
  let j = 0;
  for (let i = 0; i < p.length; i++) {
    const s = p[i]!;
    while (j < i && s.mt - p[j]!.mt > windowS) j++;
    const from = p[j]!;
    const dMt = s.mt - from.mt;
    const dD = s.d - from.d;
    const pace = s.moving && dMt > 0 && dD > 0 ? dMt / (dD / 1000) : null;
    points.push({ km: s.d / 1000, mt: s.mt, pace, hr: s.hr ?? null, ele: s.ele ?? null });
  }
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  return Array.from({ length: maxPoints }, (_, k) => points[Math.round(k * step)]!);
}

// ── Dryf tętna przy stałym tempie ────────────────────────────────────────────

/** Rozjazd tempo:tętno poniżej 5% = dobra baza tlenowa (Friel, „aerobic decoupling”). */
export const DECOUPLING_OK_PCT = 5;

export interface HalfStats {
  durationS: number;
  distanceM: number;
  paceSPerKm: number;
  avgHr: number;
}

export interface HrDrift {
  /** tempo było równe (warunek sensownego porównania) */
  steady: boolean;
  first: HalfStats;
  second: HalfStats;
  /** zmiana tętna druga połowa vs pierwsza, % */
  hrChangePct: number;
  /** zmiana tempa druga połowa vs pierwsza, % (+ = wolniej) */
  paceChangePct: number;
  /** rozjazd efektywności (prędkość/tętno) między połowami, % (+ = tętno rosło względem tempa) */
  decouplingPct: number;
  /** zmienność tempa w minutowych blokach, % (CV) */
  paceCvPct: number;
}

export interface HrDriftOptions {
  /** pomijana rozgrzewka (czas ruchu), s */
  skipStartS?: number;
  /** minimalny analizowany czas, s */
  minDurationS?: number;
  /** maks. różnica tempa połówek, % */
  maxPaceChangePct?: number;
  /** maks. zmienność tempa w blokach minutowych, % */
  maxPaceCvPct?: number;
}

function halfStats(segs: readonly Segment[]): HalfStats | null {
  let t = 0;
  let d = 0;
  let hrSum = 0;
  let hrW = 0;
  for (const s of segs) {
    t += s.dt;
    d += s.dd;
    if (s.hr !== undefined) {
      hrSum += s.hr * s.dt;
      hrW += s.dt;
    }
  }
  if (t <= 0 || d <= 0 || hrW <= 0) return null;
  return { durationS: t, distanceM: d, paceSPerKm: t / (d / 1000), avgHr: hrSum / hrW };
}

type Segment = PreparedSample & { dd: number };

function movingSegments(p: readonly PreparedSample[]): Segment[] {
  const out: Segment[] = [];
  for (let i = 1; i < p.length; i++) {
    const s = p[i]!;
    if (s.moving) out.push({ ...s, dd: s.d - p[i - 1]!.d });
  }
  return out;
}

const cvPct = (xs: readonly number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const variance = xs.reduce((acc, x) => acc + (x - m) ** 2, 0) / xs.length;
  return m > 0 ? (Math.sqrt(variance) / m) * 100 : 0;
};

/**
 * Dryf tętna: porównanie pierwszej i drugiej połowy (po rozgrzewce) — tętno, tempo i rozjazd prędkość/tętno.
 * Zwraca null, gdy brak tętna, dystansu albo za mało czasu. `steady` = tempo równe, więc wynik da się interpretować.
 */
export function hrDrift(samples: readonly ActivitySample[], options: HrDriftOptions = {}): HrDrift | null {
  const skipStartS = options.skipStartS ?? 600;
  const minDurationS = options.minDurationS ?? 1200;
  const maxPaceChangePct = options.maxPaceChangePct ?? 5;
  const maxPaceCvPct = options.maxPaceCvPct ?? 8;
  const segs = movingSegments(prepareSamples(samples)).filter((s) => s.mt > skipStartS && s.hr !== undefined);
  if (!segs.length) return null;
  const startMt = segs[0]!.mt - segs[0]!.dt;
  const endMt = segs[segs.length - 1]!.mt;
  if (endMt - startMt < minDurationS) return null;
  const mid = (startMt + endMt) / 2;
  const first = halfStats(segs.filter((s) => s.mt <= mid));
  const second = halfStats(segs.filter((s) => s.mt > mid));
  if (!first || !second) return null;

  // Zmienność tempa w blokach po 60 s ruchu.
  const blockPaces: number[] = [];
  let bt = 0;
  let bd = 0;
  for (const s of segs) {
    bt += s.dt;
    bd += s.dd;
    if (bt >= 60) {
      if (bd > 0) blockPaces.push(bt / (bd / 1000));
      bt = 0;
      bd = 0;
    }
  }

  const ef1 = 1000 / first.paceSPerKm / first.avgHr;
  const ef2 = 1000 / second.paceSPerKm / second.avgHr;
  const paceChangePct = ((second.paceSPerKm - first.paceSPerKm) / first.paceSPerKm) * 100;
  const paceCv = cvPct(blockPaces);
  return {
    steady: Math.abs(paceChangePct) <= maxPaceChangePct && paceCv <= maxPaceCvPct,
    first,
    second,
    hrChangePct: ((second.avgHr - first.avgHr) / first.avgHr) * 100,
    paceChangePct,
    decouplingPct: ((ef1 - ef2) / ef1) * 100,
    paceCvPct: paceCv,
  };
}

// ── Interwały: odcinki, rozrzut, restytucja ─────────────────────────────────

export interface IntervalRep {
  index: number;
  /** s od startu (zegar ścienny) */
  startT: number;
  endT: number;
  durationS: number;
  /** 0 = no usable distance (treadmill): show the time instead */
  distanceM: number;
  /** 0 when the distance is unknown */
  paceSPerKm: number;
  avgHr: number | null;
  maxHr: number | null;
  /** tętno na końcu odcinka (szczyt z ostatnich 15 s) */
  hrEnd: number | null;
}

export interface IntervalRest {
  /** przerwa po odcinku nr */
  afterRep: number;
  startT: number;
  endT: number;
  /** prawdziwa długość przerwy (z pauzą zegarka), s */
  durationS: number;
  distanceM: number;
  /** przerwa w miejscu (średnio < 0,5 m/s) */
  stationary: boolean;
  /** czas, gdy zegarek nie zapisywał (auto-pauza), s */
  pausedS: number;
  hrStart: number | null;
  hrEnd: number | null;
  /** spadek tętna w całej przerwie */
  hrDrop: number | null;
  /** spadek tętna po 60 s (gdy przerwa ≥ 60 s i jest pomiar) */
  hrDrop60: number | null;
}

export interface RepSpread {
  avgPaceSPerKm: number;
  fastestPaceSPerKm: number;
  slowestPaceSPerKm: number;
  /** najwolniejszy − najszybszy, s/km */
  rangeSPerKm: number;
  /** zmienność tempa odcinków, % */
  paceCvPct: number;
  /** ostatni − pierwszy, s/km (ujemne = ostatni szybciej) */
  lastVsFirstSPerKm: number;
  /** zmienność długości odcinków, % (duża = piramida, rozrzut tempa mniej miarodajny) */
  distanceCvPct: number;
}

export interface IntervalAnalysis {
  /** laps = structure recorded by the watch (workout steps, lap button); speed = guessed from the recording */
  source: "laps" | "speed";
  /** próg prędkości odcinek/przerwa, m/s */
  thresholdSpeed: number;
  reps: IntervalRep[];
  rests: IntervalRest[];
  spread: RepSpread;
}

export interface IntervalOptions {
  /** laps from the watch; used first when they clearly describe a structured session (not with `thresholdPaceSPerKm`) */
  laps?: readonly ActivityLap[] | null;
  /** próg tempa odcinka (s/km); bez niego dzielimy prędkości automatycznie na dwie grupy */
  thresholdPaceSPerKm?: number;
  /** minimalna długość odcinka, s */
  minRepS?: number;
  /** krótsze „przerwy” łączymy z odcinkiem (np. zakręt, chwilowa utrata GPS), s */
  minRestS?: number;
  /** okno wygładzania prędkości, s */
  smoothS?: number;
  /** minimalny stosunek prędkości grup szybkiej i wolnej, żeby uznać trening za interwałowy */
  minSeparation?: number;
}

/** Wygładzona prędkość w oknie ±h sekund zegara ściennego (postój i pauza = prędkość 0). */
function smoothedSpeeds(p: readonly PreparedSample[], h: number): number[] {
  const speeds: number[] = [];
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < p.length; i++) {
    const t = p[i]!.t;
    while (lo < i && p[lo]!.t < t - h) lo++;
    if (hi < i) hi = i;
    while (hi + 1 < p.length && p[hi + 1]!.t <= t + h) hi++;
    const a = p[lo]!;
    const b = p[hi]!;
    speeds.push(b.t > a.t ? (b.d - a.d) / (b.t - a.t) : 0);
  }
  return speeds;
}

/** Dwie grupy prędkości (k-średnie ważone czasem); zwraca środki grup. */
function twoMeans(values: readonly number[], weights: readonly number[]): { lo: number; hi: number } | null {
  const pairs = values.map((v, i) => [v, weights[i] ?? 0] as const).filter(([, w]) => w > 0);
  if (pairs.length < 4) return null;
  const sorted = [...pairs].sort((a, b) => a[0] - b[0]);
  const total = sorted.reduce((acc, [, w]) => acc + w, 0);
  const quantile = (q: number) => {
    let acc = 0;
    for (const [v, w] of sorted) {
      acc += w;
      if (acc >= q * total) return v;
    }
    return sorted[sorted.length - 1]![0];
  };
  let lo = quantile(0.25);
  let hi = quantile(0.9);
  for (let iter = 0; iter < 30; iter++) {
    const cut = (lo + hi) / 2;
    let ls = 0, lw = 0, hs = 0, hw = 0;
    for (const [v, w] of pairs) {
      if (v >= cut) {
        hs += v * w;
        hw += w;
      } else {
        ls += v * w;
        lw += w;
      }
    }
    if (!hw || !lw) return null;
    const nlo = ls / lw;
    const nhi = hs / hw;
    if (Math.abs(nlo - lo) < 1e-6 && Math.abs(nhi - hi) < 1e-6) break;
    lo = nlo;
    hi = nhi;
  }
  return { lo, hi };
}

/** Wartość pola w chwili t (interpolacja liniowa dystansu). */
function distanceAt(p: readonly PreparedSample[], t: number): number {
  if (!p.length) return 0;
  if (t <= p[0]!.t) return p[0]!.d;
  for (let i = 1; i < p.length; i++) {
    const b = p[i]!;
    if (b.t >= t) {
      const a = p[i - 1]!;
      return a.d + ((b.d - a.d) * (t - a.t)) / (b.t - a.t);
    }
  }
  return p[p.length - 1]!.d;
}

/** Tętno najbliższej próbki do chwili t (w granicach tolerancji). */
function hrNear(p: readonly PreparedSample[], t: number, toleranceS: number): number | null {
  let best: number | null = null;
  let bestDiff = Infinity;
  for (const s of p) {
    if (s.hr === undefined) continue;
    const diff = Math.abs(s.t - t);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = s.hr;
    }
  }
  return bestDiff <= toleranceS ? best : null;
}

/**
 * Tętno na końcu przedziału: szczyt (odcinek) albo minimum (przerwa) z ostatnich 15 s w (from, to] —
 * odporne na granice przesunięte o sekundę czy dwie. Gdy w środku nie było zapisu (auto-pauza),
 * bierzemy pierwszy pomiar po wznowieniu (do 15 s), bo to tętno z końca przerwy.
 */
function hrAtEnd(p: readonly PreparedSample[], from: number, to: number, mode: "max" | "min"): number | null {
  const tail = p.filter((s) => s.hr !== undefined && s.t > Math.max(from, to - 15) && s.t <= to).map((s) => s.hr!);
  if (tail.length) return mode === "max" ? Math.max(...tail) : Math.min(...tail);
  const after = p.find((s) => s.t > to && s.t <= to + 15 && s.hr !== undefined);
  return after?.hr ?? null;
}

/** Average (weighted by time) and highest heart rate of the samples in (from, to]. */
function hrWithin(p: readonly PreparedSample[], from: number, to: number): { avgHr: number | null; maxHr: number | null } {
  let hrSum = 0;
  let hrW = 0;
  let maxHr: number | null = null;
  for (const s of p) {
    if (s.t <= from || s.t > to || s.hr === undefined) continue;
    hrSum += s.hr * s.dt;
    hrW += s.dt;
    maxHr = maxHr === null ? s.hr : Math.max(maxHr, s.hr);
  }
  return { avgHr: hrW > 0 ? hrSum / hrW : null, maxHr };
}

/** The rest between `rep` and the next one starting at `endT`: heart-rate recovery and pauses come from the samples. */
function restAfter(p: readonly PreparedSample[], rep: IntervalRep, endT: number, durationS: number, distanceM: number): IntervalRest {
  const startT = rep.endT;
  let pausedS = 0;
  for (const s of p) {
    if (s.t > startT && s.t <= endT && s.dt > 15) pausedS += s.dt;
  }
  const hrStart = rep.hrEnd;
  const hrEnd = hrAtEnd(p, startT, endT, "min");
  const hr60 = durationS >= 60 ? hrNear(p, startT + 60, 5) : null;
  return {
    afterRep: rep.index,
    startT,
    endT,
    durationS,
    distanceM,
    stationary: durationS > 0 && distanceM / durationS < 0.5,
    pausedS: Math.min(pausedS, durationS),
    hrStart,
    hrEnd,
    hrDrop: hrStart !== null && hrEnd !== null ? hrStart - hrEnd : null,
    hrDrop60: hrStart !== null && hr60 !== null ? hrStart - hr60 : null,
  };
}

/** Pace spread of the repetitions; zeros when none of them has a usable distance. */
function repSpread(reps: readonly IntervalRep[]): RepSpread {
  const paces = reps.map((r) => r.paceSPerKm).filter((v) => v > 0);
  const first = reps[0]!.paceSPerKm;
  const last = reps[reps.length - 1]!.paceSPerKm;
  const fastest = paces.length ? Math.min(...paces) : 0;
  const slowest = paces.length ? Math.max(...paces) : 0;
  return {
    avgPaceSPerKm: paces.length ? mean(paces) : 0,
    fastestPaceSPerKm: fastest,
    slowestPaceSPerKm: slowest,
    rangeSPerKm: slowest - fastest,
    paceCvPct: cvPct(paces),
    lastVsFirstSPerKm: first > 0 && last > 0 ? last - first : 0,
    distanceCvPct: cvPct(reps.map((r) => r.distanceM)),
  };
}

/** Start times of laps are whole seconds and lap times are not: up to this difference the sum of laps is more exact. */
const LAP_CLOCK_TOLERANCE_S = 3;

/** Repetitions exactly as the watch recorded them; null when the laps do not describe a structured session. */
function intervalsFromLaps(p: readonly PreparedSample[], laps: readonly ActivityLap[] | null | undefined): IntervalAnalysis | null {
  const structure = lapStructure(laps);
  if (!structure) return null;
  const outdoors = p.some((s) => s.lat !== undefined);
  const usable = outdoors || indoorDistancesUsable(structure);
  const recorded = (from: number, to: number) => distanceAt(p, to) - distanceAt(p, from);

  const reps = structure.reps.map((b, k): IntervalRep => {
    // Without a lap distance the recording may still have one; indoors both come from the same wrong guess.
    const fromSamples = outdoors ? recorded(b.startT, b.endT) : 0;
    const distanceM = usable ? (b.distanceM ?? fromSamples) : 0;
    return {
      index: k + 1,
      startT: b.startT,
      endT: b.endT,
      durationS: b.timerS,
      distanceM,
      paceSPerKm: distanceM > 0 ? b.timerS / (distanceM / 1000) : 0,
      ...lapHr(p, b),
      hrEnd: hrAtEnd(p, b.startT, b.endT, "max"),
    };
  });
  const rests = structure.gaps.map((gap, k) => {
    const rep = reps[k]!;
    const endT = Math.max(rep.endT, reps[k + 1]!.startT);
    const wall = endT - rep.endT;
    const elapsed = gap.reduce((s, b) => s + b.elapsedS, 0);
    const known = usable && gap.every((b) => b.distanceM !== null);
    const distanceM = known ? gap.reduce((s, b) => s + b.distanceM!, 0) : outdoors ? recorded(rep.endT, endT) : 0;
    const rest = restAfter(p, rep, endT, Math.abs(wall - elapsed) <= LAP_CLOCK_TOLERANCE_S ? elapsed : wall, distanceM);
    // One repetition straight into the next: there is no rest to read recovery from.
    if (!gap.length) return { ...rest, hrEnd: null, hrDrop: null, hrDrop60: null };
    return known || outdoors ? rest : { ...rest, stationary: false };
  });

  const total = (list: readonly { distanceM: number; durationS: number }[]) => {
    const time = list.reduce((s, x) => s + x.durationS, 0);
    return time > 0 ? list.reduce((s, x) => s + x.distanceM, 0) / time : 0;
  };
  return { source: "laps", thresholdSpeed: (total(reps) + total(rests)) / 2, reps, rests, spread: repSpread(reps) };
}

/** Heart rate of a repetition: from its lap when the watch wrote both values, otherwise from the samples. */
function lapHr(p: readonly PreparedSample[], b: LapBlock): { avgHr: number | null; maxHr: number | null } {
  const lap = b.laps[0]!;
  if (b.laps.length === 1 && lap.avgHr !== null && lap.maxHr !== null) return { avgHr: lap.avgHr, maxHr: lap.maxHr };
  return hrWithin(p, b.startT, b.endT);
}

/**
 * Odcinki i przerwy treningu interwałowego. Najpierw struktura zapisana przez zegarek (`options.laps`: kroki treningu
 * albo okrążenia z przycisku), a gdy jej nie ma — wykrywanie z surowych strumieni (prędkość z dystansu, tętno).
 * Zwraca null, gdy trening nie ma co najmniej dwóch wyraźnie szybszych odcinków.
 */
export function detectIntervals(samples: readonly ActivitySample[], options: IntervalOptions = {}): IntervalAnalysis | null {
  const minRepS = options.minRepS ?? 20;
  const minRestS = options.minRestS ?? 10;
  const smoothS = options.smoothS ?? 10;
  const minSeparation = options.minSeparation ?? 1.2;
  const p = prepareSamples(samples);
  const measured = options.thresholdPaceSPerKm ? null : intervalsFromLaps(p, options.laps);
  if (measured) return measured;
  if (p.length < 4 || p[p.length - 1]!.d <= 0) return null;

  const speeds = smoothedSpeeds(p, smoothS / 2);
  let threshold: number;
  if (options.thresholdPaceSPerKm && options.thresholdPaceSPerKm > 0) {
    threshold = 1000 / options.thresholdPaceSPerKm;
  } else {
    const weights = p.map((s, i) => (i === 0 ? 0 : Math.min(s.dt, 10)));
    const groups = twoMeans(speeds, weights);
    if (!groups || groups.hi < groups.lo * minSeparation || groups.hi <= 0) return null;
    threshold = (groups.lo + groups.hi) / 2;
  }

  // Ciągi „szybko/wolno” na zegarze ściennym: [startT, endT].
  type Run = { fast: boolean; startT: number; endT: number };
  const runs: Run[] = [];
  for (let i = 1; i < p.length; i++) {
    const s = p[i]!;
    // Długa przerwa w zapisie (auto-pauza) = własna prędkość odcinka, bez wygładzania przez sąsiadów.
    const speed = s.dt > smoothS ? (s.d - p[i - 1]!.d) / s.dt : (speeds[i]! + speeds[i - 1]!) / 2;
    const fast = speed >= threshold;
    const last = runs[runs.length - 1];
    if (last && last.fast === fast) last.endT = p[i]!.t;
    else runs.push({ fast, startT: p[i - 1]!.t, endT: p[i]!.t });
  }

  // Krótkie „przerwy” wewnątrz odcinka łączymy, za krótkie odcinki traktujemy jak przerwę.
  const compact = (list: Run[]): Run[] => {
    const out: Run[] = [];
    for (const r of list) {
      const last = out[out.length - 1];
      if (last && last.fast === r.fast) last.endT = r.endT;
      else out.push({ ...r });
    }
    return out;
  };
  let merged = compact(runs);
  merged = compact(
    merged.map((r, i) =>
      !r.fast && i > 0 && i < merged.length - 1 && r.endT - r.startT < minRestS ? { ...r, fast: true } : r,
    ),
  );
  merged = compact(merged.map((r) => (r.fast && r.endT - r.startT < minRepS ? { ...r, fast: false } : r)));

  const repRuns = merged.filter((r) => r.fast);
  if (repRuns.length < 2) return null;

  const reps: IntervalRep[] = repRuns.map((r, k) => {
    const distanceM = distanceAt(p, r.endT) - distanceAt(p, r.startT);
    const durationS = r.endT - r.startT;
    return {
      index: k + 1,
      startT: r.startT,
      endT: r.endT,
      durationS,
      distanceM,
      paceSPerKm: distanceM > 0 ? durationS / (distanceM / 1000) : 0,
      ...hrWithin(p, r.startT, r.endT),
      hrEnd: hrAtEnd(p, r.startT, r.endT, "max"),
    };
  });

  const rests = reps.slice(1).map((next, k) => {
    const rep = reps[k]!;
    return restAfter(p, rep, next.startT, next.startT - rep.endT, distanceAt(p, next.startT) - distanceAt(p, rep.endT));
  });
  return { source: "speed", thresholdSpeed: threshold, reps, rests, spread: repSpread(reps) };
}

// ── Czas w strefach tętna ────────────────────────────────────────────────────

/** Zakres strefy (zgodny z HrZone z zones.ts): granice włącznie, null = bez ograniczenia. */
export interface HrZoneRange {
  code: string;
  min: number | null;
  max: number | null;
}

export interface ZoneTime {
  code: string;
  seconds: number;
  /** udział w czasie z pomiarem tętna, 0–1 */
  share: number;
}

export interface TimeInZones {
  zones: ZoneTime[];
  /** czas z pomiarem tętna, s */
  totalS: number;
  /** czas poza wszystkimi strefami, s */
  outsideS: number;
}

/**
 * Czas w strefach tętna (strefy przekazuje wołający, np. z resolveHrZones). Odcinek między próbkami ma tętno
 * próbki początkowej; przerwy w zapisie dłuższe niż `maxGapS` (pauza) się nie liczą.
 * Strefy mogą się nakładać (np. E i L) — wtedy czas liczy się w każdej pasującej.
 */
export function timeInHrZones(
  samples: readonly ActivitySample[],
  zones: readonly HrZoneRange[],
  options: { maxGapS?: number } = {},
): TimeInZones {
  const maxGapS = options.maxGapS ?? 30;
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const seconds = zones.map(() => 0);
  let totalS = 0;
  let outsideS = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    const s = sorted[i]!;
    const dt = sorted[i + 1]!.t - s.t;
    if (s.hr === undefined || dt <= 0 || dt > maxGapS) continue;
    totalS += dt;
    let matched = false;
    zones.forEach((z, k) => {
      if ((z.min === null || s.hr! >= z.min) && (z.max === null || s.hr! <= z.max)) {
        seconds[k]! += dt;
        matched = true;
      }
    });
    if (!matched) outsideS += dt;
  }
  return {
    zones: zones.map((z, k) => ({ code: z.code, seconds: seconds[k]!, share: totalS > 0 ? seconds[k]! / totalS : 0 })),
    totalS,
    outsideS,
  };
}

/** Time in the four disjoint bands from `hrBands()`; empty `TimeInZones` (no bands) when the zone set cannot be banded. */
export function timeInHrBands(samples: readonly ActivitySample[], set: HrZoneSet | null | undefined, options: { maxGapS?: number } = {}): TimeInZones | null {
  const bands = hrBands(set);
  return bands ? timeInHrZones(samples, bands, options) : null;
}

// ── "Time in heart-rate bands" card model (#1644) ─────────────────────────────

export interface HrBandsRow {
  code: "easy" | "steady" | "threshold" | "hard";
  /** lower bpm bound, null = open */
  min: number | null;
  /** upper bpm bound, null = open */
  max: number | null;
  seconds: number;
  /** share of heart-rate time, 0–1 */
  share: number;
}

/** What the activity-detail card shows: nothing, a prompt to set zones, or four bands with bpm ranges. */
export type HrBandsView = { kind: "hidden" } | { kind: "noZones" } | { kind: "bands"; rows: HrBandsRow[]; totalS: number };

/**
 * Shared card model for web and phone. Hidden for Strava rows and recordings without heart rate; a prompt when the
 * profile has no usable zones; otherwise the four disjoint bands with their bpm ranges (never colour only).
 */
export function hrBandsView(samples: readonly ActivitySample[] | undefined, set: HrZoneSet | null | undefined, source?: string): HrBandsView {
  if (source === "strava" || !samples?.some((s) => s.hr !== undefined)) return { kind: "hidden" };
  const bands = hrBands(set);
  const time = timeInHrBands(samples, set);
  if (!bands || !time || time.totalS <= 0) return time && time.totalS <= 0 ? { kind: "hidden" } : { kind: "noZones" };
  return { kind: "bands", totalS: time.totalS, rows: bands.map((b, i) => ({ code: b.code, min: b.min, max: b.max, seconds: time.zones[i]!.seconds, share: time.zones[i]!.share })) };
}

// ── Weekly easy vs hard time share (#1619) ───────────────────────────────────

/** Fewer activities with heart-rate zone data than this and the weekly picture is not shown. */
export const MIN_ZONE_ACTIVITIES_FOR_WEEK = 2;
/** Share of zone-measured time in the easy band from which the week reads as "mostly easy". */
export const MOSTLY_EASY_SHARE = 0.7;
/** Share of zone-measured time in the threshold + hard bands from which the week reads as "mostly hard". */
export const MOSTLY_HARD_SHARE = 0.4;

export interface WeekEffortShare {
  /** activities that contributed zone data */
  activities: number;
  /** time with a heart-rate reading across those activities, s */
  totalS: number;
  /** share of that time in the easy band, 0–1 */
  easyShare: number;
  /** share of that time in the threshold and hard bands, 0–1 */
  hardShare: number;
  kind: "mostlyEasy" | "mostlyHard" | "mixed";
}

/**
 * Weekly picture of effort from per-activity `timeInHrBands` results. Activities without zone data (null, no bands,
 * no heart-rate time) are skipped. Null when fewer than `MIN_ZONE_ACTIVITIES_FOR_WEEK` activities remain.
 * Descriptive only — no target.
 */
export function weekEffortShare(perActivity: ReadonlyArray<TimeInZones | null | undefined>): WeekEffortShare | null {
  let activities = 0;
  let totalS = 0;
  let easyS = 0;
  let hardS = 0;
  for (const tz of perActivity) {
    if (!tz || !(tz.totalS > 0)) continue;
    const by = (code: string) => tz.zones.find((z) => z.code === code)?.seconds ?? 0;
    activities += 1;
    totalS += tz.totalS;
    easyS += by("easy");
    hardS += by("threshold") + by("hard");
  }
  if (activities < MIN_ZONE_ACTIVITIES_FOR_WEEK || totalS <= 0) return null;
  const easyShare = easyS / totalS;
  const hardShare = hardS / totalS;
  const kind = easyShare >= MOSTLY_EASY_SHARE ? "mostlyEasy" : hardShare >= MOSTLY_HARD_SHARE ? "mostlyHard" : "mixed";
  return { activities, totalS, easyShare, hardShare, kind };
}
