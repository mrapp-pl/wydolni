import { addDays, isoWeekday } from "@wydolni/core/calendar";
import type { AdaptDay } from "@wydolni/core/plan-adapt";
import type { LibraryEntry } from "@wydolni/core/strength-library";
import { findLibraryEntry } from "@wydolni/core/strength-library";
import { safeVideoUrl } from "@wydolni/core/strength-paste";
import { runningStrengthPlan, type ReadyRace, type ScheduledReadySession } from "@wydolni/core/strength-ready-days";
import type { ReadyNote, ReadyPlan } from "@wydolni/core/strength-ready-plans";
import { isCoachProgram } from "@wydolni/data/strength";
import type { WholePlan } from "@wydolni/data/strength-whole-plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { toAdaptDay } from "@/components/plan/adapt";
import { repos } from "@/components/plan/data";
import { strengthRepo } from "./data";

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

/** Everything a ready plan has to fit in with. An existing plan is only read. */
export async function loadReadyPlansData(today: string): Promise<ReadyPlansData> {
  const repo = strengthRepo();
  // The day after the last possible session matters too: it may hold a hard run or a race.
  const to = addDays(today, READY_START_LIMIT_DAYS + 2 * LONGEST_PLAN_DAYS);
  const [programs, library, runs, races] = await Promise.all([
    repo.listPrograms(),
    repo.library(),
    repos().plan.listRange(addDays(today, 1 - isoWeekday(today)), to),
    repos().races.upcoming(addDays(today, -1)),
  ]);
  const loaded = (await Promise.all(programs.map((p) => repo.load(p.id)))).filter((p) => p !== null);
  const states = loaded.map((p) => ({ program: p.program, ...runningStrengthPlan(p.sessions, today) }));
  return {
    titles: programs.map((p) => p.title),
    running: states.filter((s) => s.running).map((s) => ({ title: s.program.title, coached: isCoachProgram(s.program), lastDay: s.lastDay })),
    taken: states.flatMap((s) => s.days),
    library,
    runs: runs.map(toAdaptDay),
    races: races.map((r) => ({ date: r.race_date, minor: r.priority === "C" })),
  };
}

export const noteText = (notes: readonly ReadyNote[]) => notes.map((n) => t(`strength.ready.notes.${n}`)).join(" ");

/** The plan name, with a number when the list already has it. */
export function freeTitle(name: string, taken: readonly string[]): string {
  if (!taken.includes(name)) return name;
  let n = 2;
  while (taken.includes(t("strength.ready.copyTitle", { title: name, n }))) n++;
  return t("strength.ready.copyTitle", { title: name, n });
}

/** The previewed plan as rows of an ordinary own plan: linked to the catalogue, with the user's own films. */
export function toWholePlan(plan: ReadyPlan, sessions: readonly ScheduledReadySession[], title: string, start: string, library: readonly LibraryEntry[]): WholePlan {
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
