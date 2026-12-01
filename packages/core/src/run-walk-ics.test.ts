import { describe, expect, it } from "vitest";
import { runWalkPlan } from "./run-walk";
import { runWalkPlanToIcs, type RunWalkIcsInput } from "./run-walk-ics";

const NOW = new Date("2026-12-01T10:00:00Z");
const labels: RunWalkIcsInput["labels"] = {
  summary: (w, n) => `Marszobieg ${w}/${n}`,
  description: (i) => `${i.reps}x${i.runMin}+${i.walkMin}; bieg ${i.totalRunMin}; ${i.durationMin} min${i.final ? "; FINAŁ" : ""}`,
  calendarName: "Plan marszobiegu",
};
const base: RunWalkIcsInput = { start: "zero", today: "2026-12-02", days: [2, 4, 6], time: "18:00", labels };

describe("runWalkPlanToIcs", () => {
  it("jedno wydarzenie na trening, zgodnie z runWalkPlan", () => {
    const r = runWalkPlanToIcs(base, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const plan = runWalkPlan({ start: "zero", today: "2026-12-02", days: [2, 4, 6] });
    expect(r.eventCount).toBe(plan.sessions.length);
    expect(r.eventCount).toBe(30);
    expect(r.start).toBe("2026-12-07");
    expect(r.ics.match(/BEGIN:VEVENT/g)).toHaveLength(30);
    expect(r.ics).toContain("DTSTART;TZID=Europe/Warsaw:20261208T180000");
    expect(r.ics).toContain("SUMMARY:Marszobieg 1/10");
    expect(r.ics).toContain("FINAŁ");
    expect(r.ics).not.toContain("RRULE:FREQ=WEEKLY");
  });

  it("start po przerwie ma mniej tygodni; UID jest stały i unikalny", () => {
    const a = runWalkPlanToIcs({ ...base, start: "break_long" }, NOW);
    const b = runWalkPlanToIcs({ ...base, start: "break_long" }, new Date("2027-01-01T00:00:00Z"));
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.eventCount).toBe(21);
    const uids = (s: string) => [...s.matchAll(/^UID:(.*)$/gm)].map((m) => m[1]);
    expect(uids(a.ics)).toEqual(uids(b.ics));
    expect(new Set(uids(a.ics)).size).toBe(21);
  });

  it("odrzuca złe dane wejściowe", () => {
    expect(runWalkPlanToIcs({ ...base, today: "jutro" }, NOW)).toEqual({ ok: false, issue: "bad_date" });
    expect(runWalkPlanToIcs({ ...base, days: [1, 2, 5] }, NOW)).toEqual({ ok: false, issue: "days" });
    expect(runWalkPlanToIcs({ ...base, days: [2, 4] }, NOW)).toEqual({ ok: false, issue: "days" });
    expect(runWalkPlanToIcs({ ...base, time: "25:00" }, NOW)).toEqual({ ok: false, issue: "time" });
    expect(runWalkPlanToIcs({ ...base, time: "" }, NOW)).toEqual({ ok: false, issue: "time" });
  });

  it("czas trwania wydarzenia = pełny trening z rozgrzewką", () => {
    const r = runWalkPlanToIcs(base, NOW);
    if (!r.ok) throw new Error("expected ok");
    // etap 1: 5 + 8×1 + 7×2 + 5 = 32 min
    expect(r.ics).toContain("DTEND;TZID=Europe/Warsaw:20261208T183200");
  });
});
