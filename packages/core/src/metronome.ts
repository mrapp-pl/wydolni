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

/** How far ahead beats are queued on the audio clock while the page is in front, in seconds. */
export const METRONOME_LOOKAHEAD_S = 0.12;
/** The same while the page is hidden (screen locked, other tab): timers are throttled there, so queue minutes in one go. */
export const METRONOME_HIDDEN_HORIZON_S = 150;

export interface MetronomeSchedule {
  /** Audio-clock times of the beats to start now, in order. */
  beats: number[];
  /** Time of the first beat that has not been queued yet. */
  nextAt: number;
}

/**
 * Pure scheduler step: beats from `nextAt` (step `intervalS`) that fall before `now + horizonS`.
 * Returns nothing for an invalid interval, so a bad value can never loop forever.
 */
export function metronomeBeatsToQueue(nextAt: number, now: number, intervalS: number, horizonS: number): MetronomeSchedule {
  const beats: number[] = [];
  if (![nextAt, now, intervalS, horizonS].every(Number.isFinite) || intervalS <= 0) return { beats, nextAt };
  let at = nextAt;
  while (at < now + horizonS) {
    beats.push(at);
    at += intervalS;
  }
  return { beats, nextAt: at };
}
