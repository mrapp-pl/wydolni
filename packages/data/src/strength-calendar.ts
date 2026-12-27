// Strength sessions that have a date (`planned_on`) as calendar facts. Local mode: read from the strength repo.
// Marker only — whether a session is done comes from `sessionProgress` in core (no counting here).

import { strengthLoadActivities, strengthMinutesOn, type StrengthDayMinutes, type StrengthLoadRow, type StrengthLoadSession } from "@wydolni/core/strength-load";
import { isStrengthOn } from "@wydolni/core/app-modules";
import type { ICalEvent } from "@wydolni/core/ical";
import { strengthRangeEvents, type StrengthIcsLabels } from "@wydolni/core/strength-ics";
import { sessionProgress } from "@wydolni/core/strength-session";
import type { DatedSession } from "@wydolni/core/strength-weeks";
import { createActivitiesRepo, type ActivityRow } from "./activities";
import type { CollectionOptions } from "./collection";
import { createModulesRepo } from "./modules";
import type { KeyValueStore } from "./store";
import { createStrengthRepo } from "./strength";

export interface StrengthCalendarDay {
  /** local day `YYYY-MM-DD` */
  day: string;
  /** session label as the coach wrote it (`A`, `B`, …) */
  label: string;
  week: number;
  /** every counted exercise is done, skipped or substituted */
  done: boolean;
}

/** Dated sessions of non-archived programs within `from`…`to` (inclusive), ordered by day. */
export async function strengthCalendarDays(store: KeyValueStore, from: string, to: string): Promise<StrengthCalendarDay[]> {
  const repo = createStrengthRepo(store);
  const out: StrengthCalendarDay[] = [];
  for (const program of await repo.listPrograms()) {
    if (program.status === "archived") continue;
    const loaded = await repo.load(program.id);
    for (const { session, items } of loaded?.sessions ?? []) {
      const day = session.plannedOn;
      if (!day || day < from || day > to) continue;
      out.push({ day, label: session.label, week: session.week, done: sessionProgress(items).complete });
    }
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.week - b.week || a.label.localeCompare(b.label));
}

/**
 * Module sessions trained within `from`…`to` as estimated `LoadActivity` rows (`strengthLoadActivities` in core).
 * No journal dedupe here: callers that also count journal strength activities use `withoutJournalDuplicates` (#2100).
 */
export async function strengthLoadIn(store: KeyValueStore, from: string, to: string): Promise<StrengthLoadRow[]> {
  return strengthLoadActivities(await loadSessions(store)).filter((a) => a.date >= from && a.date <= to);
}

type JournalRows = readonly { local_date: string; sport: string; duration_s: number | null }[] | null;

/**
 * Strength minutes for the kcal target (`strengthMinutesOn` in core): programs are read once, then any day is computed
 * without another read. With the module off nothing is read and every day is zero, so targets stay as before for users
 * without the module (#2103). A failed read never fails the caller: the days then count only the journal's sessions.
 * A session can be recorded on another day than it was planned, so the reader takes the journal's strength rows of the
 * other days itself: one day, a week and the calendar then give the same minutes whatever range the caller loaded.
 */
export async function strengthMinutesReader(store: KeyValueStore, moduleOn: boolean): Promise<(day: string, journal: JournalRows) => StrengthDayMinutes> {
  if (!moduleOn) return () => ({ minutes: 0, source: "none" });
  const [sessions, recorded] = await Promise.all([
    loadSessions(store).catch((): StrengthLoadSession[] => []),
    // Only the strength rows are asked for: a calendar month must not download the whole journal.
    createActivitiesRepo(store).activities.listIn("sport", ["strength"]).catch((): ActivityRow[] => []),
  ]);
  return (day, journal) => {
    const rows = [...(journal ?? []).filter((a) => a.local_date === day), ...recorded.filter((a) => a.local_date !== day)];
    return strengthMinutesOn(day, sessions, rows.map((a) => ({ date: a.local_date, sport: a.sport, durationS: a.duration_s ?? 0 })));
  };
}

/**
 * `strengthMinutesReader` for the user's own numbers outside a screen (goal week, monthly sheet). Asks by itself whether
 * strength counts, by the same rule as the screens (`isStrengthOn`): the chosen module or a plan written by a coach.
 */
export async function ownStrengthMinutesReader(store: KeyValueStore, options: CollectionOptions = {}): Promise<(day: string, journal: JournalRows) => StrengthDayMinutes> {
  const [modules, fromCoach] = await Promise.all([
    createModulesRepo(store, options).get().catch(() => null),
    createStrengthRepo(store, options).listPrograms().then((programs) => programs.some((p) => p.authorId !== null && p.authorId !== p.athleteId), () => false),
  ]);
  return strengthMinutesReader(store, isStrengthOn(modules, fromCoach));
}

/** One day of `strengthMinutesReader`. */
export async function strengthDayMinutes(store: KeyValueStore, day: string, journal: JournalRows, moduleOn: boolean): Promise<StrengthDayMinutes> {
  return (await strengthMinutesReader(store, moduleOn))(day, journal);
}

async function loadSessions(store: KeyValueStore): Promise<StrengthLoadSession[]> {
  const repo = createStrengthRepo(store);
  const loaded = await Promise.all((await repo.listPrograms()).map((program) => repo.load(program.id)));
  return loaded.flatMap((program) => program?.sessions ?? []);
}

/** Dated sessions of non-archived programs within `from`…`to` as calendar events (plan week .ics, issue #2097). */
export async function strengthIcsEvents(store: KeyValueStore, range: { from: string; to: string }, labels: StrengthIcsLabels): Promise<ICalEvent[]> {
  const repo = createStrengthRepo(store);
  const sessions = [];
  for (const program of await repo.listPrograms()) {
    if (program.status === "archived") continue;
    const loaded = await repo.load(program.id);
    for (const { session, items } of loaded?.sessions ?? []) {
      sessions.push({
        sessionId: session.id,
        day: session.plannedOn,
        label: session.label,
        programTitle: program.title,
        prescriptions: items.map((i) => i.prescription),
      });
    }
  }
  return strengthRangeEvents(sessions, range, labels);
}

/** Dated sessions of non-archived programs within `from`…`to` with their items — input for `strengthWeeksTable`. */
export async function strengthDatedSessions(store: KeyValueStore, from: string, to: string): Promise<DatedSession[]> {
  const repo = createStrengthRepo(store);
  const out: DatedSession[] = [];
  for (const program of await repo.listPrograms()) {
    if (program.status === "archived") continue;
    const loaded = await repo.load(program.id);
    for (const { session, items } of loaded?.sessions ?? []) {
      const day = session.plannedOn;
      if (day && day >= from && day <= to) out.push({ plannedOn: day, items });
    }
  }
  return out;
}
