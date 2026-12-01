// „Postanowienie biegowe” (#974): od km tygodniowo dziś do celu w terminie — etapy miesiąc po miesiącu.
// Progresja z reguł generatora (`WEEK_RULES`: maks. +10% na tydzień, po 3 wzrostach tydzień lżejszy −20%).
// Czysta funkcja, bez zapisu. To orientacyjne widełki wolumenu, nie porada medyczna ani ocena zdrowia.
// Import: `@wydolni/core/resolution-plan`.

import { addDays, daysBetween, isIsoDate, nextMonday } from "./calendar";
import { WEEK_RULES } from "./rules";
import { round1 } from "./round";

export type ResolutionGoal = "regular" | "5k" | "10k" | "hm" | "marathon";

/** Orientacyjny tygodniowy wolumen (km) i minimum tygodni przygotowania dla celu. */
export const RESOLUTION_GOALS: Readonly<Record<ResolutionGoal, { targetKm: number; minWeeks: number }>> = {
  regular: { targetKm: 8, minWeeks: 4 },
  "5k": { targetKm: 12, minWeeks: 8 },
  "10k": { targetKm: 22, minWeeks: 10 },
  hm: { targetKm: 32, minWeeks: 12 },
  marathon: { targetKm: 45, minWeeks: 16 },
};

const GOALS_DESC: readonly ResolutionGoal[] = ["marathon", "hm", "10k", "5k", "regular"];
/** Od ilu km tygodniowo liczymy start, gdy ktoś dopiero zaczyna. */
export const RESOLUTION_START_KM = 5;
export const RESOLUTION_MAX_WEEKS = 104;
export const RESOLUTION_MAX_KM = 150;

export interface ResolutionInput {
  /** średnio km tygodniowo dziś (0 = dopiero zaczynam) */
  weeklyKm: number;
  goal: ResolutionGoal;
  /** dziś "YYYY-MM-DD" (lokalnie) */
  today: string;
  /** termin "YYYY-MM-DD" */
  deadline: string;
}

export interface ResolutionStage {
  /** miesiąc "YYYY-MM" */
  month: string;
  /** liczba tygodni planu w tym miesiącu */
  weeks: number;
  /** wolumen pierwszego tygodnia miesiąca (km) */
  fromKm: number;
  /** najwyższy wolumen miesiąca (km) */
  toKm: number;
}

export type ResolutionIssue = "bad_date" | "past" | "too_soon" | "too_far" | "goal" | "weekly_km";

export type ResolutionResult =
  | {
      ok: true;
      goal: ResolutionGoal;
      targetKm: number;
      weeksAvailable: number;
      stages: ResolutionStage[];
      /** wolumen, który da się uczciwie osiągnąć do terminu (km tygodniowo) */
      reachedKm: number;
      /** true, gdy cel w tym terminie jest zbyt ambitny */
      tooAmbitious: boolean;
      /** najwyższy cel realny w terminie (przy zbyt ambitnym: bliższy etap pośredni); null, gdy żaden */
      nearestGoal: ResolutionGoal | null;
      /** ktoś dopiero zaczyna — liczymy start od `RESOLUTION_START_KM` */
      fromBeginner: boolean;
    }
  | { ok: false; issue: ResolutionIssue };

/** Wolumen tygodni (km) od poniedziałku po `today`: +10% na tydzień, po 3 wzrostach tydzień −20%, bez przekraczania celu. */
function weeklySeries(startKm: number, targetKm: number, weeks: number): { values: number[]; reached: number } {
  const values: number[] = [];
  let level = Math.min(startKm, targetKm);
  let buildRow = 0;
  for (let i = 0; i < weeks; i++) {
    if (level >= targetKm) {
      values.push(targetKm);
      buildRow = 0;
    } else if (buildRow >= WEEK_RULES.maxBuildWeeksInRow) {
      values.push(level * WEEK_RULES.recoveryVolumeFactor);
      buildRow = 0;
    } else {
      if (i > 0) level = Math.min(targetKm, level * (1 + WEEK_RULES.maxVolumeIncrease));
      values.push(level);
      buildRow++;
    }
  }
  return { values, reached: level };
}

/** Realistyczna oś od stanu dziś do celu; przy zbyt ambitnym celu — najbliższy uczciwy etap pośredni. Bez wyjątków. */
export function resolutionPlan(input: ResolutionInput): ResolutionResult {
  if (!isIsoDate(input.today) || !isIsoDate(input.deadline)) return { ok: false, issue: "bad_date" };
  if (!(input.goal in RESOLUTION_GOALS)) return { ok: false, issue: "goal" };
  if (!Number.isFinite(input.weeklyKm) || input.weeklyKm < 0 || input.weeklyKm > RESOLUTION_MAX_KM) return { ok: false, issue: "weekly_km" };
  if (input.deadline <= input.today) return { ok: false, issue: "past" };
  const first = nextMonday(input.today);
  const weeks = Math.floor(daysBetween(first, input.deadline) / 7);
  if (weeks < 1) return { ok: false, issue: "too_soon" };
  if (weeks > RESOLUTION_MAX_WEEKS) return { ok: false, issue: "too_far" };

  const { targetKm, minWeeks } = RESOLUTION_GOALS[input.goal];
  const fromBeginner = input.weeklyKm < RESOLUTION_START_KM;
  const startKm = Math.max(input.weeklyKm, RESOLUTION_START_KM);
  const { values, reached } = weeklySeries(startKm, targetKm, weeks);

  const stages: ResolutionStage[] = [];
  values.forEach((km, i) => {
    const month = addDays(first, i * 7).slice(0, 7);
    const last = stages.at(-1);
    if (last && last.month === month) {
      last.weeks++;
      last.toKm = Math.max(last.toKm, round1(km));
    } else {
      stages.push({ month, weeks: 1, fromKm: round1(km), toKm: round1(km) });
    }
  });

  const reachedKm = round1(reached);
  const tooAmbitious = reachedKm < targetKm || weeks < minWeeks;
  // najwyższy cel, na który wystarcza i wolumen, i czas
  const nearestGoal = GOALS_DESC.find((g) => RESOLUTION_GOALS[g].targetKm <= reachedKm + 1e-9 && RESOLUTION_GOALS[g].minWeeks <= weeks) ?? null;
  return { ok: true, goal: input.goal, targetKm, weeksAvailable: weeks, stages, reachedKm, tooAmbitious, nearestGoal, fromBeginner };
}

/** Okno sezonu noworocznego: 26 grudnia – 15 stycznia włącznie. Data lokalna `RRRR-MM-DD` (wołający podaje `todayLocal()`). */
export function isResolutionSeason(today: string): boolean {
  if (!isIsoDate(today)) return false;
  const md = today.slice(5);
  return md >= "12-26" || md <= "01-15";
}

/** Okno bloku „Na styczeń” na liście kalkulatorów: 15 grudnia – 31 stycznia włącznie. Data lokalna `RRRR-MM-DD`. */
export function isJanuaryBlockSeason(today: string): boolean {
  if (!isIsoDate(today)) return false;
  const md = today.slice(5);
  return md >= "12-15" || md <= "01-31";
}
