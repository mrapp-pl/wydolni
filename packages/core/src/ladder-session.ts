// Drabinka / piramida interwałowa: odcinki o różnych długościach (np. 400-800-1200-800-400 m) w jednym tempie,
// ze stałą przerwą między nimi. Czysta arytmetyka na liczbach użytkownika, bez zaleceń treningowych.

export const LADDER_SESSION_RANGE = {
  segments: { min: 2, max: 30 },
  segmentM: { min: 50, max: 5000 },
  paceSPerKm: { min: 120, max: 1200 },
  restS: { min: 0, max: 1800 },
} as const;

/**
 * Długości odcinków w pełnych metrach rozdzielone spacją, przecinkiem, średnikiem lub plusem
 * (np. „400 800 1200 800 400”). null: puste, nie-liczba, niecałkowite, poza zakresem lub zła liczba odcinków.
 */
export function parseSegmentList(text: string): number[] | null {
  const parts = text.split(/[\s,;+]+/).filter((p) => p !== "");
  const R = LADDER_SESSION_RANGE;
  if (parts.length < R.segments.min || parts.length > R.segments.max) return null;
  const lengths: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,5}$/.test(part)) return null;
    const m = Number(part);
    if (m < R.segmentM.min || m > R.segmentM.max) return null;
    lengths.push(m);
  }
  return lengths;
}

export interface LadderSessionInput {
  segmentsM: readonly number[];
  /** tempo wszystkich odcinków [s/km] */
  paceSPerKm: number;
  /** przerwa między odcinkami [s] */
  restSeconds: number;
}

export interface LadderSessionResult {
  segments: { meters: number; seconds: number }[];
  /** dystans szybkich odcinków [km] */
  workKm: number;
  workSeconds: number;
  /** suma przerw: (odcinki − 1) × przerwa [s] */
  restSeconds: number;
  totalSeconds: number;
}

/** null poza zakresem (2–30 odcinków po 50–5000 m, tempo 2:00–20:00/km, przerwa 0–1800 s). */
export function ladderSession(input: LadderSessionInput): LadderSessionResult | null {
  const { segmentsM, paceSPerKm, restSeconds } = input;
  const R = LADDER_SESSION_RANGE;
  if (segmentsM.length < R.segments.min || segmentsM.length > R.segments.max) return null;
  if (!segmentsM.every((m) => Number.isFinite(m) && m >= R.segmentM.min && m <= R.segmentM.max)) return null;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < R.paceSPerKm.min || paceSPerKm > R.paceSPerKm.max) return null;
  if (!Number.isFinite(restSeconds) || restSeconds < R.restS.min || restSeconds > R.restS.max) return null;
  const segments = segmentsM.map((meters) => ({ meters, seconds: (meters / 1000) * paceSPerKm }));
  const workSeconds = segments.reduce((sum, s) => sum + s.seconds, 0);
  const rest = (segmentsM.length - 1) * restSeconds;
  return {
    segments,
    workKm: segmentsM.reduce((sum, m) => sum + m, 0) / 1000,
    workSeconds,
    restSeconds: rest,
    totalSeconds: workSeconds + rest,
  };
}
