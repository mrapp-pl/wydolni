// Plany marszobiegu („Od zera do 5 km”, „Powrót po przerwie”) jako plik .ics (#1226).
// Czysta funkcja: treningi z `runWalkPlan` → wydarzenia o stałych UID (ponowny import zastępuje wpisy), bez kont i zapisu.

import { isIsoDate } from "./calendar";
import { type ICalEvent, buildICalendar } from "./ical";
import { parseClockTime } from "./race-day";
import { type RunWalkStart, runWalkPlan, stageRunMin, validTrainingDays } from "./run-walk";

export type RunWalkIcsIssue = "bad_date" | "time" | "days";

export type RunWalkIcsResult =
  | { ok: true; ics: string; eventCount: number; start: string; end: string }
  | { ok: false; issue: RunWalkIcsIssue };

export interface RunWalkIcsInput {
  start: RunWalkStart;
  /** dzień „dziś” RRRR-MM-DD (plan zaczyna się w najbliższy poniedziałek) */
  today: string;
  /** trzy dni ISO (1 = pon … 7 = niedz.), bez dwóch pod rząd */
  days: readonly number[];
  /** godzina lokalna "HH:MM" */
  time: string;
  /** teksty wydarzeń (z plików tłumaczeń) */
  labels: {
    /** tytuł, np. „Marszobieg — tydzień {week}/{weeks}” */
    summary: (week: number, weeks: number) => string;
    /** opis, np. „Rozgrzewka 5 min marszu; 3 × (7 min biegu + 2 min marszu)…” */
    description: (info: { reps: number; runMin: number; walkMin: number; totalRunMin: number; durationMin: number; final: boolean }) => string;
    calendarName: string;
  };
}

/** Plan marszobiegu → .ics: jedno wydarzenie na trening, czas trwania = pełny trening z rozgrzewką. */
export function runWalkPlanToIcs(input: RunWalkIcsInput, now: Date): RunWalkIcsResult {
  if (!isIsoDate(input.today)) return { ok: false, issue: "bad_date" };
  if (!validTrainingDays(input.days)) return { ok: false, issue: "days" };
  const minutes = parseClockTime(input.time);
  if (minutes === null || minutes >= 1440) return { ok: false, issue: "time" };
  const plan = runWalkPlan({ start: input.start, today: input.today, days: input.days });
  const events: ICalEvent[] = plan.sessions.map((s) => {
    const durationMin = Math.round(s.durationS / 60);
    return {
      uid: `runwalk-${input.start}-w${s.week}-t${s.session}`,
      summary: input.labels.summary(s.week, plan.weeks),
      date: s.date,
      startTime: input.time.trim(),
      durationMin,
      description: input.labels.description({
        reps: s.stage.reps,
        runMin: s.stage.runMin,
        walkMin: s.stage.walkMin,
        totalRunMin: stageRunMin(s.stage),
        durationMin,
        final: s.final,
      }),
    };
  });
  return { ok: true, ics: buildICalendar(events, { now, name: input.labels.calendarName }), eventCount: events.length, start: plan.start, end: plan.end };
}
