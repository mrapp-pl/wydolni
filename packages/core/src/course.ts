// Trasa startu z pliku GPX: punkty bez czasu (trasa z planera, np. Traseo) albo zapis biegu (czas pomijamy).
// Z trasy liczymy profil wysokości co 100 m, przewyższenie i odcinki km po km z kosztem terenu —
// z tego korzysta plan tempa „na wysiłek” i planer fuelingu. Zapisujemy tylko dystans i wysokość
// (bez współrzędnych), więc profil nie zdradza miejsca startu ani mety.

import { attrNumber, tagNumber, tagText, xmlElements } from "./activity-gpx";
import { ActivityParseError, MAX_ACTIVITY_POINTS, haversineM } from "./activity-model";
import { COURSE_COST_DEFAULTS } from "./predict";
import { round1 } from "./round";

export interface CourseTrackPoint {
  lat: number;
  lon: number;
  ele?: number;
}

export interface CourseTrack {
  name: string | null;
  points: CourseTrackPoint[];
}

/**
 * Czyta trasę z GPX: punkty śladu (`trkpt`) albo trasy (`rtept`), z czasem lub bez.
 * Gdy plik ma i ślad, i trasę, bierzemy ślad (gęstszy).
 */
export function parseCourseGpx(xml: string): CourseTrack {
  if (!xml || !xml.trim()) throw new ActivityParseError("EMPTY");
  if (!/<(?:[\w-]+:)?gpx\b/i.test(xml)) throw new ActivityParseError("NOT_GPX");
  const track: CourseTrackPoint[] = [];
  const route: CourseTrackPoint[] = [];
  let count = 0;
  for (const { attrs, body, name } of xmlElements(xml, "trkpt|rtept", { selfClosing: true })) {
    if (++count > MAX_ACTIVITY_POINTS) throw new ActivityParseError("TOO_BIG");
    const lat = attrNumber(attrs, "lat");
    const lon = attrNumber(attrs, "lon");
    if (lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) continue;
    const point: CourseTrackPoint = { lat, lon };
    const ele = tagNumber(body, "ele");
    if (ele !== undefined) point.ele = ele;
    (name === "trkpt" ? track : route).push(point);
  }
  const points = track.length >= 2 ? track : route;
  if (points.length < 2) throw new ActivityParseError("EMPTY");
  // nazwa śladu/trasy leży przed pierwszym segmentem albo punktem
  let name: string | null = null;
  const start = xml.search(/<(?:[\w-]+:)?(?:trk|rte)\b/i);
  if (start >= 0) {
    const rest = xml.slice(start);
    const end = rest.search(/<(?:[\w-]+:)?(?:trkseg|rtept)\b/i);
    name = tagText(rest.slice(0, end < 0 ? undefined : end), "name") || null;
  }
  return { name, points };
}

/** Profil trasy: [dystans m, wysokość m] co `stepM` (ostatni punkt na mecie). */
export interface CourseProfile {
  distanceM: number;
  points: [number, number][];
  gainM: number;
  lossM: number;
  minEleM: number;
  maxEleM: number;
}

export const COURSE_DEFAULTS = {
  /** krok profilu (m) */
  stepM: 100,
  /** okno wygładzania wysokości (m) — szum GPS/DEM nie dodaje przewyższenia */
  smoothM: 150,
  /** nachylenie (%), od którego odcinek to podbieg/zbieg */
  hillGradePct: 2,
  /** stromy podbieg (%) — bez żelu w tym miejscu */
  steepGradePct: 4,
  /** granice kosztu odcinka względem płaskiego (zbieg nie oddaje więcej, niż da się odzyskać) */
  minEffortFactor: 0.9,
  maxEffortFactor: 1.6,
} as const;


/** Profil wysokości z punktów trasy; null, gdy trasa nie ma wysokości albo ma < 200 m. */
export function courseProfile(track: CourseTrack, options: { stepM?: number; smoothM?: number } = {}): CourseProfile | null {
  const stepM = options.stepM ?? COURSE_DEFAULTS.stepM;
  const half = (options.smoothM ?? COURSE_DEFAULTS.smoothM) / 2;
  // dystans narastająco; wysokość tylko z punktów, które ją mają
  const raw: { d: number; ele: number }[] = [];
  let d = 0;
  for (let i = 0; i < track.points.length; i++) {
    const p = track.points[i]!;
    if (i > 0) d += haversineM(track.points[i - 1]!, p);
    if (p.ele !== undefined && Number.isFinite(p.ele)) raw.push({ d, ele: p.ele });
  }
  const total = d;
  if (total < 200 || raw.length < 2) return null;

  // wygładzanie: średnia wysokości w oknie ±half (dwa wskaźniki — liniowo)
  const smooth: { d: number; ele: number }[] = [];
  let lo = 0;
  let hi = 0;
  let sum = 0;
  for (const p of raw) {
    while (hi < raw.length && raw[hi]!.d <= p.d + half) sum += raw[hi++]!.ele;
    while (raw[lo]!.d < p.d - half) sum -= raw[lo++]!.ele;
    smooth.push({ d: p.d, ele: sum / (hi - lo) });
  }

  const eleAt = (x: number): number => {
    if (x <= smooth[0]!.d) return smooth[0]!.ele;
    if (x >= smooth[smooth.length - 1]!.d) return smooth[smooth.length - 1]!.ele;
    let a = 0;
    let b = smooth.length - 1;
    while (b - a > 1) {
      const mid = (a + b) >> 1;
      if (smooth[mid]!.d <= x) a = mid;
      else b = mid;
    }
    const pa = smooth[a]!;
    const pb = smooth[b]!;
    return pb.d === pa.d ? pa.ele : pa.ele + ((pb.ele - pa.ele) * (x - pa.d)) / (pb.d - pa.d);
  };

  const points: [number, number][] = [];
  for (let x = 0; x < total; x += stepM) points.push([Math.round(x), round1(eleAt(x))]);
  points.push([Math.round(total), round1(eleAt(total))]);
  return summarize(points);
}

function summarize(points: [number, number][]): CourseProfile {
  let gain = 0;
  let loss = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < points.length; i++) {
    const ele = points[i]![1];
    min = Math.min(min, ele);
    max = Math.max(max, ele);
    if (i === 0) continue;
    const diff = ele - points[i - 1]![1];
    if (diff > 0) gain += diff;
    else loss -= diff;
  }
  return { distanceM: points[points.length - 1]![0], points, gainM: Math.round(gain), lossM: Math.round(loss), minEleM: min, maxEleM: max };
}

/**
 * Skaluje profil do oficjalnego dystansu startu (GPS planera rzadko trafia co do metra).
 * Przewyższenie zostaje, zmienia się tylko oś dystansu.
 */
export function scaleProfile(profile: CourseProfile, distanceKm: number): CourseProfile {
  const target = distanceKm * 1000;
  if (!(target > 0) || !(profile.distanceM > 0)) return profile;
  const k = target / profile.distanceM;
  return summarize(profile.points.map(([d, ele]) => [Math.round(d * k), ele]));
}

/** Profil z danych zapisanych (dane z magazynu traktujemy jak dane z zewnątrz). */
export function profileFromPoints(points: readonly unknown[]): CourseProfile | null {
  const clean: [number, number][] = [];
  for (const p of points) {
    if (!Array.isArray(p) || p.length < 2) return null;
    const [d, ele] = p as unknown[];
    if (typeof d !== "number" || typeof ele !== "number" || !Number.isFinite(d) || !Number.isFinite(ele)) return null;
    if (clean.length && d <= clean[clean.length - 1]![0]) return null;
    clean.push([d, ele]);
  }
  return clean.length >= 2 ? summarize(clean) : null;
}

/** Wysokość w punkcie trasy (m), interpolacja liniowa. */
export function elevationAt(profile: CourseProfile, dM: number): number {
  const pts = profile.points;
  if (dM <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [d1, e1] = pts[i]!;
    if (dM <= d1) {
      const [d0, e0] = pts[i - 1]!;
      return d1 === d0 ? e1 : e0 + ((e1 - e0) * (dM - d0)) / (d1 - d0);
    }
  }
  return pts[pts.length - 1]![1];
}

/** Nachylenie (%) na odcinku [dM, dM + windowM] (do przodu, bo tam biegniemy). */
export function gradeAt(profile: CourseProfile, dM: number, windowM = 200): number {
  const from = Math.max(0, Math.min(dM, profile.distanceM - windowM));
  const to = Math.min(profile.distanceM, from + windowM);
  if (!(to > from)) return 0;
  return ((elevationAt(profile, to) - elevationAt(profile, from)) / (to - from)) * 100;
}

export type Terrain = "up" | "down" | "flat" | "rolling";

export interface CourseSegment {
  fromKm: number;
  toKm: number;
  gainM: number;
  lossM: number;
  /** nachylenie netto (%) */
  gradePct: number;
  /** największe nachylenie w odcinku (%) na 200 m, ze znakiem */
  maxGradePct: number;
  terrain: Terrain;
  /** koszt odcinka względem płaskiego (1 = płasko, 1,05 = 5% dłużej przy tym samym wysiłku) */
  effortFactor: number;
}

/**
 * Odcinki trasy co `splitM` (ostatni krótszy) z przewyższeniem i kosztem terenu.
 * Koszt: 1 m podbiegu = 6 m płaskiego, 1 m zbiegu oddaje 4,5 m (COURSE_COST_DEFAULTS — te same co w prognozie).
 */
export function courseSegments(profile: CourseProfile, splitM = 1000): CourseSegment[] {
  const out: CourseSegment[] = [];
  const total = profile.distanceM;
  if (!Number.isFinite(total) || !Number.isFinite(splitM) || splitM <= 0 || total / splitM > 1000) return [];
  for (let from = 0; from < total - 1e-6; from += splitM) {
    const to = Math.min(total, from + splitM);
    const len = to - from;
    // przewyższenie w odcinku po punktach profilu (z interpolacją na brzegach)
    const xs = [from, ...profile.points.map((p) => p[0]).filter((d) => d > from && d < to), to];
    let gain = 0;
    let loss = 0;
    let maxGrade = 0;
    for (let i = 1; i < xs.length; i++) {
      const diff = elevationAt(profile, xs[i]!) - elevationAt(profile, xs[i - 1]!);
      if (diff > 0) gain += diff;
      else loss -= diff;
    }
    for (let x = from; x < to; x += 100) {
      const g = gradeAt(profile, x, Math.min(200, Math.max(50, to - x)));
      if (Math.abs(g) > Math.abs(maxGrade)) maxGrade = g;
    }
    const grade = ((elevationAt(profile, to) - elevationAt(profile, from)) / len) * 100;
    const effort =
      (len + gain * COURSE_COST_DEFAULTS.upFlatEquivalentM - loss * COURSE_COST_DEFAULTS.downFlatEquivalentM) / len;
    const hill = COURSE_DEFAULTS.hillGradePct;
    const terrain: Terrain =
      grade >= hill ? "up" : grade <= -hill ? "down" : (gain / len) * 100 >= hill && (loss / len) * 100 >= hill ? "rolling" : "flat";
    out.push({
      fromKm: from / 1000,
      toKm: to / 1000,
      gainM: round1(gain),
      lossM: round1(loss),
      gradePct: round1(grade),
      maxGradePct: round1(maxGrade),
      terrain,
      effortFactor: Math.min(COURSE_DEFAULTS.maxEffortFactor, Math.max(COURSE_DEFAULTS.minEffortFactor, effort)),
    });
  }
  return out;
}
