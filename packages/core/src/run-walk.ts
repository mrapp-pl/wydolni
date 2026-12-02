// Plany „od zera” i „powrót po przerwie”: marszobieg aż do 30 minut biegu bez przerwy. Własna drabina etapów
// (nie kopia żadnego programu): łączny czas biegu w treningu rośnie najwyżej o 5 minut z tygodnia na tydzień,
// a gdy pierwszy raz biegniemy ciągiem, chwilowo spada; odcinki biegu się wydłużają, przerwy w marszu skracają. Każdy trening: 5 min szybkiego marszu na rozgrzewkę,
// część główna, 5 min marszu na koniec. Trzy treningi w tygodniu, nigdy dwa dni pod rząd.

import { addDays, isoWeekday, nextMonday } from "./calendar";

export interface RunWalkStage {
  /** numer etapu 1–10 */
  stage: number;
  /** powtórzenia (bieg + marsz); ostatnie powtórzenie bez marszu, gdy walkMin = 0 */
  reps: number;
  runMin: number;
  /** marsz po każdym odcinku biegu (min); 0 = bieg ciągły */
  walkMin: number;
}

/** Drabina etapów: tydzień = etap. Bieg w treningu: 8 → 12 → 15 → 20 → 21 → 24 → 28 → 25 → 28 → 30 min. */
export const RUN_WALK_STAGES: readonly RunWalkStage[] = [
  { stage: 1, reps: 8, runMin: 1, walkMin: 2 },
  { stage: 2, reps: 6, runMin: 2, walkMin: 2 },
  { stage: 3, reps: 5, runMin: 3, walkMin: 2 },
  { stage: 4, reps: 4, runMin: 5, walkMin: 2 },
  { stage: 5, reps: 3, runMin: 7, walkMin: 2 },
  { stage: 6, reps: 3, runMin: 8, walkMin: 1 },
  { stage: 7, reps: 2, runMin: 14, walkMin: 2 },
  { stage: 8, reps: 1, runMin: 25, walkMin: 0 },
  { stage: 9, reps: 1, runMin: 28, walkMin: 0 },
  { stage: 10, reps: 1, runMin: 30, walkMin: 0 },
];

export const WARMUP_MIN = 5;
export const COOLDOWN_MIN = 5;

/** Skąd startujemy: od zera albo po przerwie (dłuższa przerwa = niższy etap startowy). */
export type RunWalkStart = "zero" | "break_long" | "break_short";

/** Etap startowy: od zera — 1; przerwa ponad 3 miesiące — 4; przerwa 1–3 miesiące — 6. */
export const START_STAGE: Readonly<Record<RunWalkStart, number>> = { zero: 1, break_long: 4, break_short: 6 };

/** Minuty biegu w części głównej. */
export const stageRunMin = (s: RunWalkStage) => s.reps * s.runMin;

/** Czas całego treningu w sekundach (rozgrzewka + część główna + marsz na koniec). Ostatni marsz w części głównej
 *  zastępuje marsz na koniec — nie dublujemy go. */
export function stageDurationS(s: RunWalkStage): number {
  const walks = s.walkMin > 0 ? (s.reps - 1) * s.walkMin : 0;
  return (WARMUP_MIN + stageRunMin(s) + walks + COOLDOWN_MIN) * 60;
}

/** Jak odcinek czuć w wersji z wózkiem: opis wysiłku zamiast tempa. */
export type StrollerEffort = "brisk-walk" | "talk-jog" | "easy-walk";

export interface StrollerStep {
  kind: "warmup" | "run" | "walk" | "cooldown";
  seconds: number;
  effort: StrollerEffort;
}

const STROLLER_EFFORT: Readonly<Record<StrollerStep["kind"], StrollerEffort>> = {
  warmup: "brisk-walk",
  run: "talk-jog",
  walk: "easy-walk",
  cooldown: "easy-walk",
};

/**
 * Trening etapu dla osoby z wózkiem: te same odcinki co `RUN_WALK_STAGES`, ale każdy opisany wysiłkiem
 * („da się powiedzieć całe zdanie”), nigdy tempem. Ostatni marsz części głównej zastępuje schłodzenie
 * (jak w `stageDurationS`), więc suma sekund = `stageDurationS(stage)`.
 */
export function strollerSteps(stage: RunWalkStage): StrollerStep[] {
  const step = (kind: StrollerStep["kind"], minutes: number): StrollerStep => ({
    kind,
    seconds: minutes * 60,
    effort: STROLLER_EFFORT[kind],
  });
  const steps: StrollerStep[] = [step("warmup", WARMUP_MIN)];
  for (let i = 0; i < stage.reps; i++) {
    steps.push(step("run", stage.runMin));
    if (stage.walkMin > 0 && i < stage.reps - 1) steps.push(step("walk", stage.walkMin));
  }
  steps.push(step("cooldown", COOLDOWN_MIN));
  return steps;
}

/** Dni tygodnia (ISO: 1 = pon … 7 = niedz.) z trzema treningami bez dwóch dni pod rząd (także niedz.→pon.). */
export function validTrainingDays(days: readonly number[]): boolean {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length !== 3 || sorted.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) return false;
  const gaps = [sorted[1]! - sorted[0]!, sorted[2]! - sorted[1]!, sorted[0]! + 7 - sorted[2]!];
  return gaps.every((g) => g >= 2);
}

export const DEFAULT_TRAINING_DAYS: readonly number[] = [2, 4, 6];

export interface RunWalkSession {
  date: string;
  /** tydzień programu od 1 */
  week: number;
  stage: RunWalkStage;
  /** który trening w tygodniu (1–3) */
  session: number;
  durationS: number;
  /** ostatni trening programu — sprawdzian 30 minut */
  final: boolean;
}

export interface RunWalkPlan {
  start: string;
  end: string;
  weeks: number;
  sessions: RunWalkSession[];
}

/**
 * Program od etapu startowego do 30 minut biegu. Zaczyna się w najbliższy poniedziałek (dziś, jeśli dziś
 * poniedziałek); treningi w wybrane dni tygodnia. Nie układa treningów przed `today`.
 */
export function runWalkPlan(input: { start: RunWalkStart; today: string; days?: readonly number[] }): RunWalkPlan {
  const days = input.days && validTrainingDays(input.days) ? [...input.days].sort((a, b) => a - b) : [...DEFAULT_TRAINING_DAYS];
  const first = START_STAGE[input.start];
  const stages = RUN_WALK_STAGES.filter((s) => s.stage >= first);
  const monday = nextMonday(input.today);
  const sessions: RunWalkSession[] = [];
  stages.forEach((stage, i) => {
    const weekMonday = addDays(monday, i * 7);
    days.forEach((wd, j) => {
      sessions.push({
        date: addDays(weekMonday, wd - isoWeekday(weekMonday)),
        week: i + 1,
        stage,
        session: j + 1,
        durationS: stageDurationS(stage),
        final: i === stages.length - 1 && j === days.length - 1,
      });
    });
  });
  return { start: monday, end: addDays(monday, stages.length * 7 - 1), weeks: stages.length, sessions };
}

// ── „Marszobieg na dziś”: jedna sesja o wybranej długości (bez planu tygodni) ──────────────────────────────────
export const RUN_WALK_LEVELS = ["pierwszy-raz", "dobrze", "powrot"] as const;
export type RunWalkLevel = (typeof RUN_WALK_LEVELS)[number];
export const RUN_WALK_MINUTES = [20, 30, 40] as const;
export type RunWalkMinutes = (typeof RUN_WALK_MINUTES)[number];

/** Etap drabiny, z którego bierzemy rytm bieg/marsz: pierwszy raz = 1 (1 + 2 min), powrót = 4 (5 + 2), dobrze = 6 (8 + 1).
 *  Bieg rośnie, marsz maleje wraz z poziomem. */
const LEVEL_STAGE: Readonly<Record<RunWalkLevel, number>> = { "pierwszy-raz": 1, powrot: 4, dobrze: 6 };

export interface RunWalkSegment {
  kind: "warmup" | "run" | "walk" | "cooldown";
  seconds: number;
}
export interface RunWalkDaySession {
  level: RunWalkLevel;
  minutes: RunWalkMinutes;
  segments: RunWalkSegment[];
  runSeconds: number;
}

/** Sesja na dziś: rozgrzewka (marsz), tyle pełnych powtórzeń bieg/marsz, ile się mieści, resztę czasu marsz, schłodzenie.
 *  Suma odcinków = `minutes`. Bez temp i tętna. */
export function buildRunWalkSession(input: { level: RunWalkLevel; minutes: RunWalkMinutes }): RunWalkDaySession {
  const { level, minutes } = input;
  const st = RUN_WALK_STAGES.find((s) => s.stage === LEVEL_STAGE[level])!;
  const mainS = (minutes - WARMUP_MIN - COOLDOWN_MIN) * 60;
  const repS = (st.runMin + st.walkMin) * 60;
  const reps = Math.floor(mainS / repS);
  const segments: RunWalkSegment[] = [{ kind: "warmup", seconds: WARMUP_MIN * 60 }];
  for (let i = 0; i < reps; i++) {
    segments.push({ kind: "run", seconds: st.runMin * 60 });
    segments.push({ kind: "walk", seconds: st.walkMin * 60 });
  }
  const rest = mainS - reps * repS;
  if (rest > 0) segments.push({ kind: "walk", seconds: rest });
  segments.push({ kind: "cooldown", seconds: COOLDOWN_MIN * 60 });
  const runSeconds = segments.filter((s) => s.kind === "run").reduce((a, s) => a + s.seconds, 0);
  return { level, minutes, segments, runSeconds };
}

// ---- Oś czasu treningu (dla stopera): czyste funkcje, bez zegara ----

export type RunWalkPhase = "warmup" | "run" | "walk" | "cooldown";

export interface RunWalkTimelineSegment {
  phase: RunWalkPhase;
  /** numer powtórzenia (od 1) dla `run` i `walk`; 0 dla rozgrzewki i schłodzenia */
  rep: number;
  startS: number;
  endS: number;
}

export interface RunWalkTimeline {
  stage: number;
  reps: number;
  totalS: number;
  segments: RunWalkTimelineSegment[];
}

/** Oś czasu treningu: rozgrzewka, powtórzenia bieg/marsz, schłodzenie. Ostatni marsz części głównej zastępuje
 *  schłodzenie (spójnie z `stageDurationS`), więc `totalS === stageDurationS(stage)`. */
export function runWalkTimeline(stage: RunWalkStage): RunWalkTimeline {
  const segments: RunWalkTimelineSegment[] = [];
  let t = 0;
  const add = (phase: RunWalkPhase, rep: number, min: number) => {
    if (min <= 0) return;
    segments.push({ phase, rep, startS: t, endS: t + min * 60 });
    t += min * 60;
  };
  add("warmup", 0, WARMUP_MIN);
  for (let r = 1; r <= stage.reps; r++) {
    add("run", r, stage.runMin);
    if (r < stage.reps) add("walk", r, stage.walkMin);
  }
  add("cooldown", 0, COOLDOWN_MIN);
  return { stage: stage.stage, reps: stage.reps, totalS: t, segments };
}

export interface RunWalkPosition {
  done: boolean;
  phase: RunWalkPhase | null;
  rep: number;
  /** sekundy do zmiany fazy (0, gdy koniec treningu) */
  remainingS: number;
  /** postęp bieżącego odcinka 0–1 */
  segmentProgress: number;
  /** postęp całego treningu 0–1 */
  totalProgress: number;
  /** następna faza (null przy ostatnim odcinku lub po końcu) */
  next: RunWalkPhase | null;
}

/** Gdzie jesteśmy po `elapsedSec` sekundach od startu. Granica należy do następnego odcinka; t < 0 traktujemy jak 0. */
export function segmentAt(timeline: RunWalkTimeline, elapsedSec: number): RunWalkPosition {
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  if (t >= timeline.totalS) {
    return { done: true, phase: null, rep: 0, remainingS: 0, segmentProgress: 1, totalProgress: 1, next: null };
  }
  const i = timeline.segments.findIndex((s) => t < s.endS);
  const seg = timeline.segments[i]!;
  const len = seg.endS - seg.startS;
  return {
    done: false,
    phase: seg.phase,
    rep: seg.rep,
    remainingS: seg.endS - t,
    segmentProgress: (t - seg.startS) / len,
    totalProgress: t / timeline.totalS,
    next: timeline.segments[i + 1]?.phase ?? null,
  };
}

/** Etap z parametru adresu (?e=4); złe lub obce wartości dają etap 1 — link od obcej osoby nigdy nie wywala widoku. */
export function stageFromParam(raw: string | null): RunWalkStage {
  const n = raw !== null && /^\d{1,2}$/.test(raw) ? Number(raw) : 1;
  return RUN_WALK_STAGES.find((s) => s.stage === n) ?? RUN_WALK_STAGES[0]!;
}
