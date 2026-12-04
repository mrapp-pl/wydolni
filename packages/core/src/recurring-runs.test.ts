import { describe, expect, it } from "vitest";
import { freshRecurringRuns, groupRecurringByWeekday, parseRecurringRun, type RecurringRun } from "./recurring-runs";

const base = {
  id: "bieg-przyklad",
  name: "Bieg Przykładowy",
  city: "Przykładowo",
  weekday: 6,
  time: "09:00",
  startPlace: "Park Miejski, główna brama",
  sourceUrl: "https://organizator.example/",
  checkedAt: "2026-12-01",
  free: true,
};

describe("parseRecurringRun", () => {
  it("accepts a valid entry", () => {
    const r = parseRecurringRun(base);
    expect(r.ok).toBe(true);
  });
  it("rejects a missing or non-https source", () => {
    expect(parseRecurringRun({ ...base, sourceUrl: "" }).ok).toBe(false);
    expect(parseRecurringRun({ ...base, sourceUrl: "http://x.example/" }).ok).toBe(false);
  });
  it("rejects personal-data fields and contact data in text", () => {
    expect(parseRecurringRun({ ...base, organiserEmail: "a@b.pl" }).ok).toBe(false);
    expect(parseRecurringRun({ ...base, startPlace: "dzwoń 600 123 456" }).ok).toBe(false);
    expect(parseRecurringRun({ ...base, name: "kontakt a@b.pl" }).ok).toBe(false);
  });
  it("rejects bad weekday, time and date", () => {
    expect(parseRecurringRun({ ...base, weekday: 0 }).ok).toBe(false);
    expect(parseRecurringRun({ ...base, weekday: 8 }).ok).toBe(false);
    expect(parseRecurringRun({ ...base, time: "25:00" }).ok).toBe(false);
    expect(parseRecurringRun({ ...base, checkedAt: "2026-02-30" }).ok).toBe(false);
    expect(parseRecurringRun({ ...base, free: "yes" }).ok).toBe(false);
  });
  it("rejects non-objects", () => {
    expect(parseRecurringRun(null).ok).toBe(false);
    expect(parseRecurringRun([]).ok).toBe(false);
  });
});

describe("groupRecurringByWeekday", () => {
  const run = (o: Partial<RecurringRun>): RecurringRun => ({ ...(base as RecurringRun), ...o });
  it("orders weekdays from Monday and runs by time", () => {
    const groups = groupRecurringByWeekday([run({ id: "a", weekday: 7, time: "10:00" }), run({ id: "b", weekday: 6, time: "09:30" }), run({ id: "c", weekday: 6, time: "08:00" })]);
    expect(groups.map((g) => g.label)).toEqual(["Sobota", "Niedziela"]);
    expect(groups[0]?.runs.map((r) => r.id)).toEqual(["c", "b"]);
  });
  it("returns no groups for no runs", () => {
    expect(groupRecurringByWeekday([])).toEqual([]);
  });
});

describe("freshRecurringRuns", () => {
  it("drops entries checked more than 90 days ago", () => {
    const r = base as RecurringRun;
    expect(freshRecurringRuns([r], "2027-03-01")).toHaveLength(1);
    expect(freshRecurringRuns([r], "2027-03-02")).toHaveLength(0);
  });
});
