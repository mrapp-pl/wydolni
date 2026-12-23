// Trening na zegarek: dzień planu → kroki (rozgrzewka, odcinki z celem tempa ±3 s albo tętna, przerwy,
// schłodzenie). Czysta logika bez SDK — kodowanie do pliku FIT robi `workout-fit.ts` wyłącznie na serwerze.

import { getUnit, type Level } from "./catalog";
import { LONG_INSERTS, WORK_SPECS } from "./generator";
import { type PaceZone, zonePace } from "./paces";
import type { PlanPaces } from "./plan-paces";
import { scaleReps } from "./rules";
import type { HrZone } from "./zones";

export type StepIntensity = "warmup" | "active" | "recovery" | "cooldown" | "rest";

export type StepDuration = { type: "distance"; meters: number } | { type: "time"; seconds: number } | { type: "open" };

export type StepTarget =
  | { type: "pace"; fastSecPerKm: number; slowSecPerKm: number }
  | { type: "hr"; low: number; high: number }
  | { type: "open" };

export interface WorkoutStep {
  kind: "step";
  intensity: StepIntensity;
  duration: StepDuration;
  target: StepTarget;
  /** krótka nazwa kroku (np. „5×2 km”) */
  name?: string;
}

export interface WorkoutRepeat {
  kind: "repeat";
  count: number;
  steps: WorkoutStep[];
}

export interface Workout {
  name: string;
  steps: (WorkoutStep | WorkoutRepeat)[];
}

/** Tolerancja celu tempa na odcinkach (s/km w każdą stronę). */
export const PACE_TOLERANCE_S = 3;
/** Limity pliku (walidacja wejścia API). */
export const WORKOUT_LIMITS = { maxSteps: 40, maxRepeat: 50, maxDistanceM: 100_000, maxTimeS: 6 * 3600 } as const;

export interface PlanDayWorkoutInput {
  unitCode: string | null;
  /** tytuł dnia z planu, np. „5×2 km” (liczba powtórzeń) */
  title: string | null;
  distanceKm: number;
  t10k: number | null;
  hrZones?: readonly HrZone[] | null;
  level: Level;
  target: "pace" | "hr";
  /** paces kept with the day (level-based plan); then the steps come from its title and description */
  paces?: PlanPaces | null;
  /** day description, read only for the warm-up ("Rozgrzewka ok. 2 km") and the rest between repetitions ("przerwa 1:30") */
  description?: string | null;
  /** The day has its own description (e.g. from a coach): intervals from the catalogue could contradict it. Not used with `paces`. */
  ownText?: boolean;
}

const step = (intensity: StepIntensity, duration: StepDuration, target: StepTarget = { type: "open" }, name?: string): WorkoutStep => ({
  kind: "step",
  intensity,
  duration,
  target,
  ...(name ? { name } : {}),
});

const km = (x: number): StepDuration => ({ type: "distance", meters: Math.round(x * 1000) });

/** Czas przerwy z opisu katalogu: 90" → 90 s, 2' → 120 s, 2:30–3:00 → 150 s (dolna granica). */
export function parseRecoveryTime(text: string | undefined): number | null {
  if (!text) return null;
  const clock = /(\d+):(\d{2})/.exec(text);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const sec = /(\d+)\s*"/.exec(text);
  if (sec) return Number(sec[1]);
  const min = /(\d+)(?:[–-]\d+)?\s*'/.exec(text);
  if (min) return Number(min[1]) * 60;
  return null;
}

/**
 * Cel kroku: tempo strefy (odcinki: środek ±3 s, spokojne: cały zakres) albo tętno strefy.
 * Bez T10K / stref tętna — cel otwarty (biegacz prowadzi się sam).
 */
function targetFor(zone: PaceZone | null, input: PlanDayWorkoutInput, narrow: boolean): StepTarget {
  if (!zone || zone === "R") return { type: "open" };
  if (input.target === "hr") {
    const hr = input.hrZones?.find((z) => z.code === zone);
    if (hr && hr.min !== null && hr.max !== null) return { type: "hr", low: Math.round(hr.min), high: Math.round(hr.max) };
  }
  const own = input.paces?.[zone];
  if (!own && (input.t10k === null || !(input.t10k > 0))) return { type: "open" };
  const pace = own ?? zonePace(input.t10k!, zone);
  if (!narrow) return { type: "pace", fastSecPerKm: Math.round(pace.fast), slowSecPerKm: Math.round(pace.slow) };
  const mid = (pace.fast + pace.slow) / 2;
  return { type: "pace", fastSecPerKm: Math.round(mid - PACE_TOLERANCE_S), slowSecPerKm: Math.round(mid + PACE_TOLERANCE_S) };
}

const number = (text: string) => Number(text.replace(",", "."));

/**
 * Steps of a day from a level-based plan (level-plan.ts), read from its title: "5×1 km", "10×200 m podbieg",
 * "2,5 km ciągiem", "21 km, w tym 3×3 km", "24 km, ostatnie 4 km w tempie progowym", "8 km spokojnie + 6×100 m".
 * null = a title we do not know (then the catalog unit decides, as for other days).
 */
function fittedSteps(title: string, input: PlanDayWorkoutInput): Workout["steps"] | null {
  const total = input.distanceKm;
  const zones = input.paces ?? {};
  const zone = (["THM", "T10K", "T5K", "I", "Q"] as const).find((z) => zones[z]) ?? (zones.R ? "R" : null);
  const easy = (x: number, intensity: StepIntensity = "active") => step(intensity, km(x), targetFor(zones.L ? "L" : "E", input, false));
  const repeated = /(\d+)×(\d+(?:,\d+)?) (km|m)\b/.exec(title);
  const reps = repeated ? Number(repeated[1]) : 0;
  const rep = repeated ? number(repeated[2]!) / (repeated[3] === "m" ? 1000 : 1) : 0;

  const strides = /^\d+(?:,\d+)? km spokojnie \+ /.test(title);
  if (strides && repeated) {
    return [easy(Math.max(1, total - reps * 0.2)), { kind: "repeat", count: reps, steps: [step("active", km(rep), { type: "open" }, "100 m"), step("recovery", km(0.1))] }];
  }
  if (/^\d+(?:,\d+)? km spokojnie$/.test(title)) return [step("active", km(total), targetFor(zones.L ? "L" : "E", input, false), title)];

  const finish = /, ostatnie (\d+(?:,\d+)?) km/.exec(title);
  if (finish) {
    const work = number(finish[1]!);
    return [easy(total - work), step("active", km(work), targetFor(zone, input, true), `${finish[1]} km`)];
  }
  if (/^\d+(?:,\d+)? km, w tym /.test(title) && repeated) {
    // 1 km easy after every part; the last of them belongs to the end of the run
    const before = total - reps * (rep + 1);
    const work = step("active", km(rep), targetFor(zone, input, true), `${repeated[2]} ${repeated[3]}`);
    return [easy(before), { kind: "repeat", count: reps, steps: [work, easy(1, "recovery")] }];
  }
  const steady = /^(\d+(?:,\d+)?) km ciągiem$/.exec(title);
  if (steady) {
    const work = number(steady[1]!);
    const warm = (total - work) / 2;
    return [easy(warm, "warmup"), step("active", km(work), targetFor(zone, input, true), title), easy(warm, "cooldown")];
  }
  if (repeated && title.startsWith(repeated[0])) {
    const rest = /przerwa (\d+):(\d{2})/.exec(input.description ?? "");
    const restS = rest ? Number(rest[1]) * 60 + Number(rest[2]) : null;
    const written = /Rozgrzewka ok\. (\d+(?:,\d+)?) km/.exec(input.description ?? "");
    const warm = written ? number(written[1]!) : total >= reps * rep + 5.5 ? 2 : 1.5;
    const recovery = restS !== null ? step("recovery", { type: "time", seconds: restS }) : step("recovery", km(rep));
    const work = step("active", km(rep), targetFor(title.includes("podbieg") ? null : zone, input, true), `${repeated[2]} ${repeated[3]}`);
    return [easy(warm, "warmup"), { kind: "repeat", count: reps, steps: [work, recovery] }, easy(warm, "cooldown")];
  }
  return null;
}

/**
 * Kroki treningu dla dnia planu; null dla dni bez biegu (odpoczynek, start) i dla dnia z własnym opisem, gdy katalog
 * ma dla tej jednostki rozpiskę z odcinkami (plik mówiłby co innego niż opis).
 */
export function workoutFromPlanDay(input: PlanDayWorkoutInput): Workout | null {
  const workout = catalogWorkout(input);
  return workout && input.ownText && !input.paces && workoutStepCount(workout) > 1 ? null : workout;
}

function catalogWorkout(input: PlanDayWorkoutInput): Workout | null {
  const code = input.unitCode;
  const unit = code ? getUnit(code) : undefined;
  const distance = input.distanceKm > 0 ? input.distanceKm : 0;
  const title = (input.title ?? "").trim();
  const name = [code, title].filter(Boolean).join(" ") || "Bieg";
  if (!unit || !code) return distance > 0 ? { name, steps: [step("active", km(distance), { type: "open" }, title || undefined)] } : null;

  if (input.paces && distance > 0) {
    const steps = fittedSteps(title, input);
    if (steps) return { name, steps };
  }

  const warm = input.level === "A" ? 1.5 : 2;
  const spec = WORK_SPECS[code];
  const insert = LONG_INSERTS[code];

  // rytmy / przyspieszenia po biegu easy
  if (code === "E5" || code === "K10" || code === "K1") {
    const reps = Number(/(\d+)×/.exec(title)?.[1] ?? spec?.reps ?? 6);
    const easy = Math.max(0, distance - reps * 0.2);
    return {
      name,
      steps: [
        ...(easy > 0 ? [step("active", km(easy), targetFor("E", input, false))] : []),
        { kind: "repeat", count: reps, steps: [step("active", km(0.1), { type: "open" }, "100 m"), step("recovery", km(0.1))] },
      ],
    };
  }

  // długi z wstawką: L + strefa (D3/D4 na końcu, pozostałe w środku)
  if (insert && distance > insert.km) {
    const easy = distance - insert.km;
    const work = step("active", km(insert.km), targetFor(insert.zone, input, true), `${String(insert.km).replace(".", ",")} km`);
    const atEnd = code === "D3" || code === "D4";
    return {
      name,
      steps: atEnd
        ? [step("active", km(easy), targetFor("L", input, false)), work]
        : [step("active", km(easy / 2), targetFor("L", input, false)), work, step("active", km(easy / 2), targetFor("L", input, false))],
    };
  }

  // ciągły próg (P1: „25 min ciągiem”)
  if (code === "P1") {
    const min = Number(/(\d+)\s*min/.exec(title)?.[1] ?? 25);
    return {
      name,
      steps: [step("warmup", km(warm)), step("active", { type: "time", seconds: min * 60 }, targetFor("Q", input, true), title || undefined), step("cooldown", km(warm))],
    };
  }

  // odcinki z rozpiski generatora
  if (spec && (spec.km || spec.min)) {
    const reps = Number(/(\d+)×/.exec(title)?.[1] ?? scaleReps(spec.reps, input.level));
    const work = step(
      "active",
      spec.km ? km(spec.km) : { type: "time", seconds: (spec.min ?? 0) * 60 },
      spec.zone ? targetFor(spec.zone, input, true) : { type: "open" },
      spec.text(reps).replace(/^\d+×/, ""),
    );
    const restS = parseRecoveryTime(unit.recovery);
    const rest = spec.jogKm
      ? step("recovery", km(spec.jogKm))
      : restS
        ? step("rest", { type: "time", seconds: restS })
        : step("recovery", { type: "open" });
    return {
      name,
      steps: [step("warmup", km(warm)), { kind: "repeat", count: Math.max(1, reps), steps: [work, rest] }, step("cooldown", km(warm))],
    };
  }

  // spokojny bieg, długi, drugi zakres — jeden krok z zakresem strefy
  const zone: PaceZone | null =
    unit.category === "D" ? "L" : unit.category === "E" || unit.category === "G" ? "E" : (unit.paceZones.find((z) => z !== "R") ?? null);
  if (unit.category === "E" || unit.category === "D" || code === "P8" || code === "P10" || code === "G8") {
    return { name, steps: [step("active", distance > 0 ? km(distance) : { type: "open" }, targetFor(zone, input, false), title || undefined)] };
  }

  // reszta katalogu (fartlek, piramidy, podbiegi): rozgrzewka, część główna wg opisu, schłodzenie
  return { name, steps: [step("warmup", km(warm)), step("active", { type: "open" }, { type: "open" }, title || unit.name), step("cooldown", km(warm))] };
}

/** Liczba wiadomości kroków w pliku (powtórzenie = kroki + 1). */
export function workoutStepCount(workout: Workout): number {
  return workout.steps.reduce((n, s) => n + (s.kind === "repeat" ? s.steps.length + 1 : 1), 0);
}

/** Walidacja kroków z zewnątrz (API): granice wartości i liczba kroków. */
export function isValidWorkout(workout: Workout): boolean {
  if (!workout.name || workout.steps.length === 0 || workoutStepCount(workout) > WORKOUT_LIMITS.maxSteps) return false;
  const okStep = (s: WorkoutStep): boolean => {
    const d = s.duration;
    if (d.type === "distance" && !(d.meters > 0 && d.meters <= WORKOUT_LIMITS.maxDistanceM)) return false;
    if (d.type === "time" && !(d.seconds > 0 && d.seconds <= WORKOUT_LIMITS.maxTimeS)) return false;
    const t = s.target;
    if (t.type === "pace" && !(t.fastSecPerKm >= 120 && t.slowSecPerKm <= 1200 && t.fastSecPerKm < t.slowSecPerKm)) return false;
    if (t.type === "hr" && !(t.low >= 40 && t.high <= 230 && t.low < t.high)) return false;
    return true;
  };
  return workout.steps.every((s) =>
    s.kind === "repeat" ? s.count >= 1 && s.count <= WORKOUT_LIMITS.maxRepeat && s.steps.length > 0 && s.steps.every(okStep) : okStep(s),
  );
}
