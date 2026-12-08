/**
 * Geometry of the brand motifs shared by web (SVG) and mobile (plain Views, no `react-native-svg`).
 * Pure functions, no randomness: the same seed always gives the same line (stable SSR, stable screenshots).
 */
export const ROUTE_PROFILES: readonly (readonly number[])[] = [
  [12, 12, 10, 7, 8, 5, 6, 9, 7, 4, 5, 8, 10, 9, 6, 3, 5, 8, 11, 10],
  [10, 9, 9, 6, 4, 6, 8, 7, 5, 3, 4, 7, 9, 10, 8, 6, 4, 5, 8, 9],
  [11, 8, 5, 6, 9, 11, 9, 6, 3, 4, 7, 10, 11, 8, 5, 6, 9, 10, 8, 7],
];

export type RoutePoint = { x: number; y: number };

/** Points of the elevation-profile line inside a `width` × `height` box (1 px padding top and bottom). */
export function routePoints(seed = 0, width = 240, height = 16): RoutePoint[] {
  const profile = ROUTE_PROFILES[Math.abs(Math.trunc(seed)) % ROUTE_PROFILES.length]!;
  const step = width / (profile.length - 1);
  return profile.map((y, i) => ({ x: i * step, y: (y / 12) * (height - 2) + 1 }));
}

export type RouteSegment = { cx: number; cy: number; length: number; angleDeg: number };

/** The same line as straight segments (centre, length, rotation), for renderers that cannot draw paths. */
export function routeSegments(points: readonly RoutePoint[]): RouteSegment[] {
  const out: RouteSegment[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    out.push({ cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, length: Math.hypot(dx, dy), angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI });
  }
  return out;
}

/** Bar heights of the "pace rhythm" motif: one bar per split, taller = faster than the set's fastest split. Shared by web (SVG) and phone (Views). */
export function paceRhythmBars(paces: readonly number[], height = 32, minShare = 0.35): number[] {
  const valid = paces.filter((p) => Number.isFinite(p) && p > 0);
  if (valid.length === 0) return paces.map(() => height * minShare);
  const fastest = Math.min(...valid);
  return paces.map((p) => {
    if (!Number.isFinite(p) || p <= 0) return height * minShare;
    const share = Math.min(1, Math.max(minShare, (fastest / p) ** 3));
    return Math.round(height * share * 10) / 10;
  });
}


/**
 * Column heights of the "elevation profile" motif for renderers without paths (phone Views): the altitude samples are
 * averaged into `columns` buckets and scaled between `minShare` and 1 of `height`. Flat routes draw mid-height columns.
 * Returns an empty list when fewer than two finite samples are given (nothing honest to draw).
 */
export function elevationBars(samples: readonly number[], columns = 40, height = 40, minShare = 0.12): number[] {
  const pts = samples.filter((v) => Number.isFinite(v));
  if (pts.length < 2) return [];
  const n = Math.min(columns, pts.length);
  const buckets: number[] = [];
  for (let i = 0; i < n; i++) {
    const from = Math.floor((i * pts.length) / n);
    const to = Math.max(from + 1, Math.floor(((i + 1) * pts.length) / n));
    const slice = pts.slice(from, to);
    buckets.push(slice.reduce((s, v) => s + v, 0) / slice.length);
  }
  const min = Math.min(...buckets);
  const max = Math.max(...buckets);
  const range = max - min;
  return buckets.map((v) => {
    const share = range === 0 ? 0.5 : minShare + ((v - min) / range) * (1 - minShare);
    return Math.round(height * share * 10) / 10;
  });
}
