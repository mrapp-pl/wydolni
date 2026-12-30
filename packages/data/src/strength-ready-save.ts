// Saving a ready strength plan, shared by web and phone: what it has to fit in with, and the preview as an ordinary own plan.
// Texts stay with the apps (translation files). Import from "@wydolni/data/strength-ready-save".
import { addDays, isoWeekday } from "@wydolni/core/calendar";
import type { AdaptDay } from "@wydolni/core/plan-adapt";
import { findLibraryEntry, type LibraryEntry } from "@wydolni/core/strength-library";
import { safeVideoUrl } from "@wydolni/core/strength-paste";
import { runningStrengthPlan, type ReadyRace, type ScheduledReadySession } from "@wydolni/core/strength-ready-days";
import type { ReadyNote, ReadyPlan } from "@wydolni/core/strength-ready-plans";
import { isCoachProgram, type createStrengthRepo } from "./strength";
import type { WholePlan } from "./strength-whole-plan";

/** How far ahead a ready plan may start; the running plan is read once for the whole range. */
export const READY_START_LIMIT_DAYS = 180;
const LONGEST_PLAN_DAYS = 8 * 7;

export interface ReadyPlansData {
  /** Titles on the user's list, to keep the new one apart. */
  titles: string[];
  /** Plans still being trained. */
  running: { title: string; coached: boolean; lastDay: string | null }[];
  taken: string[];
  library: LibraryEntry[];
  runs: AdaptDay[];
  races: ReadyRace[];
}

export interface ReadyPlansSources {
  strength: Pick<ReturnType<typeof createStrengthRepo>, "listPrograms" | "library" | "load">;
  /** Days of the running plan, oldest and newest day included. */
  runs: (from: string, to: string) => Promise<AdaptDay[]>;
  races: (from: string) => Promise<readonly { race_date: string; priority: string | null }[]>;
}

/** Everything a ready plan has to fit in with. An existing plan is only read. */
export async function loadReadyPlans(sources: ReadyPlansSources, today: string): Promise<ReadyPlansData> {
  const repo = sources.strength;
  // The day after the last possible session matters too: it may hold a hard run or a race.
  const to = addDays(today, READY_START_LIMIT_DAYS + 2 * LONGEST_PLAN_DAYS);
  const [programs, library, runs, races] = await Promise.all([
    repo.listPrograms(),
    repo.library(),
    sources.runs(addDays(today, 1 - isoWeekday(today)), to),
    sources.races(addDays(today, -1)),
  ]);
  const loaded = (await Promise.all(programs.map((p) => repo.load(p.id)))).filter((p) => p !== null);
  const states = loaded.map((p) => ({ program: p.program, ...runningStrengthPlan(p.sessions, today) }));
  return {
    titles: programs.map((p) => p.title),
    running: states.filter((s) => s.running).map((s) => ({ title: s.program.title, coached: isCoachProgram(s.program), lastDay: s.lastDay })),
    taken: states.flatMap((s) => s.days),
    library,
    runs,
    races: races.map((r) => ({ date: r.race_date, minor: r.priority === "C" })),
  };
}

/** The first day after the plans still being trained; null when there are none or one of them has no dates. */
export function dayAfterRunningPlans(running: ReadyPlansData["running"], today: string): string | null {
  if (running.length === 0) return null;
  let last = today;
  for (const { lastDay } of running) {
    if (lastDay === null) return null;
    if (lastDay > last) last = lastDay;
  }
  return addDays(last, 1);
}

/** The plan name, with a number when the list already has it. */
export function freeTitle(name: string, taken: readonly string[], numbered: (n: number) => string): string {
  if (!taken.includes(name)) return name;
  let n = 2;
  while (taken.includes(numbered(n))) n++;
  return numbered(n);
}

/** The previewed plan as rows of an ordinary own plan: linked to the catalogue, with the user's own films. */
export function toWholePlan(
  plan: ReadyPlan,
  sessions: readonly ScheduledReadySession[],
  title: string,
  start: string,
  library: readonly LibraryEntry[],
  noteText: (notes: readonly ReadyNote[]) => string,
): WholePlan {
  return {
    title,
    weeks: plan.weeks,
    startsOn: start,
    sessions: sessions.map((s) => ({
      week: s.week,
      label: s.label,
      plannedOn: s.date,
      items: s.rows.map((r) => ({
        exercise: r.exercise,
        catalog_key: r.catalogKey,
        reps_text: r.repsText,
        sets: r.sets,
        rir: r.rir,
        tempo: r.tempo,
        rest_text: r.restText,
        coach_comment: noteText(r.notes),
        video_url: safeVideoUrl(findLibraryEntry(library, r.exercise, r.catalogKey)?.videoUrl ?? "") ?? "",
        optional: r.optional,
      })),
    })),
  };
}
