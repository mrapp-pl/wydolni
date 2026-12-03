/** Signal times for workout timers (run/walk, intervals): pure functions, no clock and no audio. */

export interface CueSegment {
  phase: string;
  rep: number;
  startS: number;
  endS: number;
}

export interface CueTimeline<S extends CueSegment = CueSegment> {
  totalS: number;
  segments: readonly S[];
}

export interface Cue<P extends string = string> {
  /** seconds from the moment of the call to the signal (always > 0) */
  inS: number;
  /** phase that starts at this signal; null for the end of the workout */
  phase: P | null;
  rep: number;
  done: boolean;
}

/** Signals still ahead after `elapsedS` seconds: one at each later segment start and one at the end.
 *  A boundary already reached (start <= elapsed) is not repeated, so resume after a pause never doubles a beep. */
export function cuesAfter<S extends CueSegment>(timeline: CueTimeline<S>, elapsedS: number): Cue<S["phase"]>[] {
  const t = Number.isFinite(elapsedS) ? Math.max(0, elapsedS) : 0;
  const cues: Cue<S["phase"]>[] = [];
  for (const s of timeline.segments) {
    if (s.startS > t) cues.push({ inS: s.startS - t, phase: s.phase, rep: s.rep, done: false });
  }
  if (timeline.segments.length > 0 && timeline.totalS > t) {
    cues.push({ inS: timeline.totalS - t, phase: null, rep: 0, done: true });
  }
  return cues;
}
