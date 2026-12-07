import { describe, expect, it } from "vitest";
import type { AdaptDay } from "./plan-adapt";
import { loggedRunDates, missedSentenceKind, weekMissed } from "./week-missed";

// 2026-12-07 is a Monday. S1 = interval session (quality), E1 = easy run; check catalog codes used elsewhere.
const day = (id: string, date: string, unit: string | null, status: AdaptDay["status"] = "planned", distanceKm = 8): AdaptDay => ({
  id,
  date,
  unit,
  distanceKm,
  durationS: 0,
  kind: "run",
  status,
});

describe("weekMissed", () => {
  it("is empty when nothing has passed or everything is done", () => {
    expect(weekMissed([day("a", "2026-12-07", "E1")], { today: "2026-12-07" })).toEqual([]);
    expect(weekMissed([day("a", "2026-12-07", "E1", "done")], { today: "2026-12-09" })).toEqual([]);
    expect(weekMissed([], { today: "2026-12-09" })).toEqual([]);
  });

  it("lists a missed easy run with date and distance and a let-go suggestion", () => {
    const r = weekMissed([day("a", "2026-12-07", "E1", "planned", 7.25)], { today: "2026-12-09" });
    expect(r).toEqual([{ id: "a", date: "2026-12-07", distanceKm: 7.3, durationS: 0, action: "skip", toDate: null, reason: "missedEasy" }]);
  });

  it("does not count a day with a logged run", () => {
    expect(weekMissed([day("a", "2026-12-07", "E1")], { today: "2026-12-09", doneDates: ["2026-12-07"] })).toEqual([]);
  });

  it("ignores other weeks and skipped days", () => {
    const days = [day("old", "2026-11-30", "E1"), day("s", "2026-12-07", "E1", "skipped")];
    expect(weekMissed(days, { today: "2026-12-09" })).toEqual([]);
  });

  it("suggests moving a missed key session to a free day, with the date", () => {
    const r = weekMissed([day("q", "2026-12-07", "K3")], { today: "2026-12-09" });
    expect(r).toHaveLength(1);
    expect(r[0]!.action === "move" ? r[0]!.toDate : "skip").toBe("2026-12-09");
  });

  it("lets a key session go when the rest of the week has no safe day", () => {
    const days = [day("q", "2026-12-07", "K3"), day("h1", "2026-12-09", "K3"), day("h2", "2026-12-11", "K3"), day("e", "2026-12-10", "E1"), day("e2", "2026-12-12", "E1"), day("e3", "2026-12-13", "E1")];
    const r = weekMissed(days, { today: "2026-12-09" });
    expect(r[0]).toMatchObject({ id: "q", action: "skip", reason: "missedDrop" });
  });

  it("picks the same sentence kind for web and phone", () => {
    expect(missedSentenceKind({ distanceKm: 7.3, toDate: "2026-12-09" })).toBe("move");
    expect(missedSentenceKind({ distanceKm: 7.3, toDate: null })).toBe("skip");
    expect(missedSentenceKind({ distanceKm: 0, toDate: "2026-12-09" })).toBe("moveTime");
    expect(missedSentenceKind({ distanceKm: 0, toDate: null })).toBe("time");
  });

  it("counts only runs with distance or time as logged", () => {
    const runs = [
      { date: "2026-12-07", distanceKm: 5, durationS: 0 },
      { date: "2026-12-08", distanceKm: 0, durationS: 1800 },
      { date: "2026-12-09", distanceKm: 0, durationS: 0 },
    ];
    expect(loggedRunDates(runs)).toEqual(["2026-12-07", "2026-12-08"]);
  });
});
