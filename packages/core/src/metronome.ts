// Running metronome: beat interval from cadence (steps per minute). Pure functions, no timers or audio.

export const METRONOME_BPM = { min: 150, max: 200, default: 170 } as const;

/** Rounds to a whole BPM and clamps to the supported range; non-finite input falls back to the default. */
export function clampMetronomeBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return METRONOME_BPM.default;
  return Math.min(METRONOME_BPM.max, Math.max(METRONOME_BPM.min, Math.round(bpm)));
}

/** Live value while the user is typing: a whole number already inside the range, otherwise null (keep the draft, clamp on blur). */
export function metronomeBpmFromDraft(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= METRONOME_BPM.min && n <= METRONOME_BPM.max ? n : null;
}

/** Reads `?bpm=` from the URL: only a plain integer in range counts, anything else gives the default. */
export function metronomeBpmFromParam(raw: string | null | undefined): number {
  if (raw == null || !/^\d{2,3}$/.test(raw.trim())) return METRONOME_BPM.default;
  const n = Number(raw.trim());
  return n >= METRONOME_BPM.min && n <= METRONOME_BPM.max ? n : METRONOME_BPM.default;
}

/** Time between two steps in milliseconds for a cadence in range, otherwise null. */
export function beatIntervalMs(bpm: number): number | null {
  if (!Number.isFinite(bpm) || bpm < METRONOME_BPM.min || bpm > METRONOME_BPM.max) return null;
  return 60000 / bpm;
}

export interface MetronomeRow {
  bpm: number;
  intervalMs: number;
}

/** Interval table for the no-JavaScript view; default 150–200 in steps of 10. */
export function metronomeTable(step = 10): MetronomeRow[] {
  const s = Number.isFinite(step) && step >= 1 ? Math.floor(step) : 10;
  const rows: MetronomeRow[] = [];
  for (let bpm: number = METRONOME_BPM.min; bpm <= METRONOME_BPM.max; bpm += s) {
    rows.push({ bpm, intervalMs: 60000 / bpm });
  }
  return rows;
}
