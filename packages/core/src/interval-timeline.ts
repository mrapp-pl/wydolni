// Stoper interwałów: trening zapisany czasami (nie dystansem), np. 6 × 3 min / 90 s truchtu. Czyste funkcje bez
// zegara: oś czasu, pozycja w czasie, szablony i zapis w adresie (link od znajomego nigdy nie psuje widoku).
// Bez temp, tętna i stref — to tylko podział czasu; tempo liczy `pace`/`czasy-odcinkow`.

export type IntervalPhase = "warmup" | "work" | "jog" | "rest" | "cooldown";
export type RecoveryKind = "jog" | "rest";

export interface IntervalBlock {
  reps: number;
  workS: number;
  recoverS: number;
  recovery: RecoveryKind;
}

export interface IntervalWorkout {
  warmupS: number;
  cooldownS: number;
  blocks: IntervalBlock[];
}

export interface IntervalSegment {
  phase: IntervalPhase;
  /** numer powtórzenia w całym treningu (od 1) dla `work`, `jog`, `rest`; 0 dla rozgrzewki i schłodzenia */
  rep: number;
  startS: number;
  endS: number;
}

export interface IntervalTimeline {
  totalS: number;
  /** liczba odcinków pracy w całym treningu */
  reps: number;
  segments: IntervalSegment[];
}

export const INTERVAL_LIMITS = {
  maxBlocks: 12,
  maxReps: 30,
  minWorkS: 5,
  maxWorkS: 1800,
  maxRecoverS: 1200,
  maxWarmupS: 1800,
  maxTotalS: 3 * 3600,
} as const;

export const DEFAULT_WARMUP_S = 600;
export const DEFAULT_COOLDOWN_S = 300;

const block = (reps: number, workS: number, recoverS: number, recovery: RecoveryKind = "jog"): IntervalBlock => ({
  reps,
  workS,
  recoverS,
  recovery,
});

export type IntervalTemplateId = "6x3min" | "10x1min" | "8x30s" | "pyramid";

export interface IntervalTemplate {
  id: IntervalTemplateId;
  workout: IntervalWorkout;
}

const tpl = (id: IntervalTemplateId, blocks: IntervalBlock[]): IntervalTemplate => ({
  id,
  workout: { warmupS: DEFAULT_WARMUP_S, cooldownS: DEFAULT_COOLDOWN_S, blocks },
});

/** Gotowe szablony. Piramida = osobne bloki po 1 powtórzeniu, żeby przerwa rosła razem z odcinkiem. */
export const INTERVAL_TEMPLATES: readonly IntervalTemplate[] = [
  tpl("6x3min", [block(6, 180, 90)]),
  tpl("10x1min", [block(10, 60, 60)]),
  tpl("8x30s", [block(8, 30, 90, "rest")]),
  tpl("pyramid", [block(1, 60, 60), block(1, 120, 90), block(1, 180, 120), block(1, 120, 90), block(1, 60, 60)]),
];

/** Całkowity czas treningu w sekundach. */
export function intervalDurationS(w: IntervalWorkout): number {
  return intervalTimeline(w).totalS;
}

/** Oś czasu: rozgrzewka, odcinki pracy z przerwami, schłodzenie. Po ostatnim odcinku pracy nie ma przerwy (od razu
 *  schłodzenie); po ostatnim powtórzeniu wcześniejszego bloku przerwa jest (to przerwa między seriami). */
export function intervalTimeline(w: IntervalWorkout): IntervalTimeline {
  const segments: IntervalSegment[] = [];
  let t = 0;
  const add = (phase: IntervalPhase, rep: number, s: number) => {
    if (s <= 0) return;
    segments.push({ phase, rep, startS: t, endS: t + s });
    t += s;
  };
  add("warmup", 0, w.warmupS);
  let rep = 0;
  w.blocks.forEach((b, bi) => {
    for (let r = 1; r <= b.reps; r++) {
      rep += 1;
      add("work", rep, b.workS);
      const last = bi === w.blocks.length - 1 && r === b.reps;
      if (!last) add(b.recovery, rep, b.recoverS);
    }
  });
  add("cooldown", 0, w.cooldownS);
  return { totalS: t, reps: rep, segments };
}

export interface IntervalPosition {
  done: boolean;
  phase: IntervalPhase | null;
  rep: number;
  /** sekundy do zmiany fazy (0 po końcu) */
  remainingS: number;
  segmentProgress: number;
  totalProgress: number;
  next: IntervalPhase | null;
}

/** Gdzie jesteśmy po `elapsedSec` sekundach. Granica należy do następnego odcinka; t < 0 i NaN traktujemy jak 0. */
export function phaseAt(timeline: IntervalTimeline, elapsedSec: number): IntervalPosition {
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  if (timeline.segments.length === 0 || t >= timeline.totalS) {
    return { done: true, phase: null, rep: 0, remainingS: 0, segmentProgress: 1, totalProgress: 1, next: null };
  }
  const i = timeline.segments.findIndex((s) => t < s.endS);
  const seg = timeline.segments[i]!;
  return {
    done: false,
    phase: seg.phase,
    rep: seg.rep,
    remainingS: seg.endS - t,
    segmentProgress: (t - seg.startS) / (seg.endS - seg.startS),
    totalProgress: t / timeline.totalS,
    next: timeline.segments[i + 1]?.phase ?? null,
  };
}

// ---- Zapis w adresie: ?u=600&d=300&b=6x180-90j_1x60-60r ----

const int = (v: string | undefined): number | null => (v !== undefined && /^\d{1,5}$/.test(v) ? Number(v) : null);

/** Czy trening mieści się w limitach (ochrona przed absurdalnymi linkami). */
export function validIntervalWorkout(w: IntervalWorkout): boolean {
  const L = INTERVAL_LIMITS;
  if (w.blocks.length < 1 || w.blocks.length > L.maxBlocks) return false;
  if (!Number.isInteger(w.warmupS) || w.warmupS < 0 || w.warmupS > L.maxWarmupS) return false;
  if (!Number.isInteger(w.cooldownS) || w.cooldownS < 0 || w.cooldownS > L.maxWarmupS) return false;
  for (const b of w.blocks) {
    if (!Number.isInteger(b.reps) || b.reps < 1 || b.reps > L.maxReps) return false;
    if (!Number.isInteger(b.workS) || b.workS < L.minWorkS || b.workS > L.maxWorkS) return false;
    if (!Number.isInteger(b.recoverS) || b.recoverS < 0 || b.recoverS > L.maxRecoverS) return false;
  }
  return intervalTimeline(w).totalS <= L.maxTotalS;
}

/** Trening z parametrów adresu; wartość błędna, obca lub poza limitami daje `null` (wywołujący bierze szablon). */
export function intervalWorkoutFromParams(p: { u?: string | null; d?: string | null; b?: string | null }): IntervalWorkout | null {
  if (!p.b) return null;
  const warmupS = p.u == null ? DEFAULT_WARMUP_S : int(p.u);
  const cooldownS = p.d == null ? DEFAULT_COOLDOWN_S : int(p.d);
  if (warmupS === null || cooldownS === null) return null;
  const blocks: IntervalBlock[] = [];
  for (const part of p.b.split("_")) {
    const m = /^(\d{1,3})x(\d{1,5})-(\d{1,5})([jr])$/.exec(part);
    if (!m) return null;
    blocks.push({ reps: Number(m[1]), workS: Number(m[2]), recoverS: Number(m[3]), recovery: m[4] === "r" ? "rest" : "jog" });
    if (blocks.length > INTERVAL_LIMITS.maxBlocks) return null;
  }
  const w: IntervalWorkout = { warmupS, cooldownS, blocks };
  return validIntervalWorkout(w) ? w : null;
}

/** Parametry adresu dla treningu (odwrotność `intervalWorkoutFromParams`). */
export function intervalWorkoutToParams(w: IntervalWorkout): { u: string; d: string; b: string } {
  return {
    u: String(w.warmupS),
    d: String(w.cooldownS),
    b: w.blocks.map((b) => `${b.reps}x${b.workS}-${b.recoverS}${b.recovery === "rest" ? "r" : "j"}`).join("_"),
  };
}

/** Szablon po id (np. z `?s=pyramid`); nieznany id daje pierwszy szablon. */
export function intervalTemplateById(id: string | null | undefined): IntervalTemplate {
  return INTERVAL_TEMPLATES.find((x) => x.id === id) ?? INTERVAL_TEMPLATES[0]!;
}

