// Paces of a level-based plan (level-plan.ts) and their text form kept with the plan day.
//
// Older plan days have no paces of their own: the app counts them from the profile's 10 km pace with fixed multipliers
// (`zonePace`). Those multipliers make threshold and easy runs too slow for slower runners, because a 10 km race lasts them
// an hour or longer. New days carry the paces they were built with, so a saved plan never changes on its own.

import { type PaceRange, type PaceZone, PACE_ZONES, fitnessIndex, paceAtFitnessFraction, sustainableVo2Fraction, timeForFitnessIndex } from "./paces";
import { formatPace, parseDuration } from "./time";

export type PlanPaces = Partial<Record<PaceZone, PaceRange>>;

/** Easy running as a share of the fitness index: from relaxed to very relaxed. */
export const EASY_FITNESS_SHARE = { fast: 0.67, slow: 0.57 } as const;
/** Threshold is a range: the 60-minute pace and up to this many seconds per km slower. */
const THRESHOLD_WIDTH_S = 5;
/** Short repetitions (200 m) as a share of the 5 km pace. */
const REPETITION_OF_5K = { fast: 0.95, slow: 0.98 } as const;

/** Pace (s/km) a runner with this fitness index can hold for about 60 minutes. */
export const sixtyMinutePace = (index: number): number => paceAtFitnessFraction(index, sustainableVo2Fraction(60));

/** Fitness index of a runner whose measured threshold pace is `pace` (s/km), i.e. the inverse of `sixtyMinutePace`. */
export const indexFromThreshold = (pace: number): number | null => (pace > 0 ? fitnessIndex(3600 / pace, 3600) : null);

const racePaceFor = (index: number, distanceKm: number): number => (timeForFitnessIndex(index, distanceKm) ?? 0) / distanceKm;

/**
 * All paces of a plan from the fitness index. A threshold measured in a lab test replaces the calculated one, and when it
 * does not fit the index (5 km pace slower than the measured threshold) the rest is counted from the measurement too.
 */
export function planPaces(input: { index: number; labThresholdPace?: number | null }): Record<Exclude<PaceZone, "Z2">, PaceRange> {
  const lab = input.labThresholdPace && input.labThresholdPace > 0 ? input.labThresholdPace : null;
  let index = input.index;
  if (lab !== null) {
    const fromLab = indexFromThreshold(lab);
    const easyFast = paceAtFitnessFraction(index, EASY_FITNESS_SHARE.fast);
    if (fromLab !== null && (racePaceFor(index, 5) >= lab || easyFast <= lab + THRESHOLD_WIDTH_S)) index = fromLab;
  }
  const five = racePaceFor(index, 5);
  const ten = racePaceFor(index, 10);
  const half = racePaceFor(index, 21.0975);
  const threshold = lab ?? sixtyMinutePace(index);
  const easy = { fast: paceAtFitnessFraction(index, EASY_FITNESS_SHARE.fast), slow: paceAtFitnessFraction(index, EASY_FITNESS_SHARE.slow) };
  return {
    E: easy,
    L: easy,
    Q: { fast: threshold, slow: threshold + THRESHOLD_WIDTH_S },
    THM: { fast: half, slow: half },
    T10K: { fast: ten, slow: ten },
    T5K: { fast: five, slow: five },
    I: { fast: five, slow: five },
    R: { fast: five * REPETITION_OF_5K.fast, slow: five * REPETITION_OF_5K.slow },
  };
}

const rangeText = (range: PaceRange): string => {
  const a = formatPace(range.fast);
  const b = formatPace(range.slow);
  return a === b ? a : `${a}–${b}`;
};

const kmText = (km: number) => String(Math.round(km * 10) / 10).replace(".", ",");

/**
 * Work and paces of a day in one text, kept in the plan day's `intensity` column: "THM 9 km @4:16 · L @5:13–5:56".
 * `parseWorkKm` reads the km as before, `parsePlanPaces` reads the paces.
 */
export function formatPlanPaces(work: Partial<Record<PaceZone, number>>, paces: PlanPaces): string {
  const parts: string[] = [];
  for (const zone of [...PACE_ZONES].reverse()) {
    const km = work[zone] ?? 0;
    const pace = paces[zone];
    if (km > 0) parts.push(`${zone} ${kmText(km)} km${pace ? ` @${rangeText(pace)}` : ""}`);
    else if (pace) parts.push(`${zone} @${rangeText(pace)}`);
  }
  return parts.join(" · ");
}

/** Paces kept with the day; null for days saved without them (older plans, days set by hand). */
export function parsePlanPaces(text: string | null | undefined): PlanPaces | null {
  if (!text) return null;
  const paces: PlanPaces = {};
  for (const m of text.matchAll(/\b(E|L|Q|THM|T10K|T5K|I|R)(?: \d+(?:[.,]\d+)? km)? @(\d{1,2}:\d{2})(?:–(\d{1,2}:\d{2}))?/g)) {
    const fast = parseDuration(m[2]!);
    const slow = m[3] ? parseDuration(m[3]) : fast;
    if (fast && slow && slow >= fast) paces[m[1] as PaceZone] = { fast, slow };
  }
  return Object.keys(paces).length > 0 ? paces : null;
}

/** The `intensity` text with its km of work but without paces; null when nothing is left. For a day a person rewrote. */
export function dropPlanPaces(text: string | null | undefined): string | null {
  const parts = (text ?? "").split(" · ").map((part) => part.replace(/ @\d{1,2}:\d{2}(–\d{1,2}:\d{2})?/, "").trim());
  return parts.filter((part) => / /.test(part)).join(" · ") || null;
}

/**
 * What stays of a day's own paces when it becomes easy (eased, shortened): its easy pace, never the hard one.
 * null for days without paces of their own.
 */
export function easyPacesOnly(text: string | null | undefined, zone: "E" | "L"): string | null {
  const paces = parsePlanPaces(text);
  const easy = paces?.[zone] ?? paces?.E ?? paces?.L;
  return easy ? formatPlanPaces({}, { [zone]: easy }) : null;
}

/** Shortest warm-up and cool-down (km) with which a hard session still makes sense. */
export const MIN_WARM_KM = 1;

/** Warm-up and cool-down (km) written in the description of a hard session of a level-based plan; null = none there. */
export function warmUpKm(description: string | null | undefined): number | null {
  const parts = [...(description ?? "").matchAll(WARM_UP)].map((m) => Number(m[2]!.replace(",", ".")));
  return parts.length === 2 ? Math.min(...parts) : null;
}

const WARM_UP = /(Rozgrzewka|Schłodzenie) ok\. (\d+(?:,\d+)?) km/g;

/**
 * Description of a hard session from a level-based plan done on fewer km (below zero: more): repetitions, rest and
 * paces stay, only the warm-up and the cool-down get shorter. null when they would be under 1 km, or the text has none (long and easy runs).
 */
export function shortenWarmUp(description: string | null | undefined, lessKm: number): string | null {
  const warm = warmUpKm(description);
  if (warm === null || warm - lessKm / 2 < MIN_WARM_KM - 1e-9) return null;
  return description!.replace(WARM_UP, (_, name: string, km: string) => `${name} ok. ${kmText(Number(km.replace(",", ".")) - lessKm / 2)} km`);
}

/** "THM 4:16 · L 5:13–5:56" for the day card; null when the day has no paces of its own. */
export function planPacesText(intensity: string | null | undefined): string | null {
  const paces = parsePlanPaces(intensity);
  if (!paces) return null;
  return (Object.entries(paces) as [PaceZone, PaceRange][]).map(([zone, range]) => `${zone} ${rangeText(range)}`).join(" · ");
}
