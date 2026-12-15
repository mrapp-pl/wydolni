import { describe, expect, it } from "vitest";
import { OBSERVATION_RULES as R, strengthBeforeKeyRun, trendsObservations, weekObservations } from "./week-observations";

const today = "2026-12-14";
const intervals = (date: string) => ({ date, durationMin: 60, rpe: 8 });
const longRun = (date: string) => ({ date, durationMin: 100, distanceKm: 20 });
const easy = (date: string) => ({ date, durationMin: 40, rpe: 3 });

describe("strengthBeforeKeyRun", () => {
  it("counts heavy strength days followed the next day by a hard or long run", () => {
    expect(strengthBeforeKeyRun(["2026-12-08", "2026-12-12"], [intervals("2026-12-09"), longRun("2026-12-13")], today)).toBe(2);
  });

  it("ignores the same day, the day after the run and easy runs", () => {
    const runs = [intervals("2026-12-09"), easy("2026-12-12")];
    expect(strengthBeforeKeyRun(["2026-12-09", "2026-12-10", "2026-12-11"], runs, today)).toBe(0);
  });

  it("counts a strength day once and stays inside the window", () => {
    const start = "2026-12-01"; // first day of the 14-day window ending on 14.12
    expect(strengthBeforeKeyRun(["2026-12-08", "2026-12-08"], [intervals("2026-12-09"), easy("2026-12-09")], today)).toBe(1);
    expect(strengthBeforeKeyRun(["2026-11-30"], [intervals(start)], today)).toBe(0);
    expect(strengthBeforeKeyRun([today], [intervals("2026-12-15")], today)).toBe(0);
  });

  it("returns 0 without data", () => {
    expect(strengthBeforeKeyRun([], [intervals("2026-12-09")], today)).toBe(0);
    expect(strengthBeforeKeyRun(["2026-12-08"], [], today)).toBe(0);
  });
});

describe("weekObservations — STRENGTH_BEFORE_KEY_RUN", () => {
  it("fires from the minimum count, with the count as a parameter", () => {
    expect(weekObservations({ loggedDays: 5, strengthBeforeKeyRun: R.strengthBeforeKeyRunMin })).toEqual([
      { rule: "STRENGTH_BEFORE_KEY_RUN", messageKey: "weekObs.STRENGTH_BEFORE_KEY_RUN", params: { count: R.strengthBeforeKeyRunMin } },
    ]);
  });

  it("stays silent for one clash, thin data or a bad number", () => {
    expect(weekObservations({ loggedDays: 5, strengthBeforeKeyRun: 1 })).toEqual([]);
    expect(weekObservations({ loggedDays: 2, strengthBeforeKeyRun: 3 })).toEqual([]);
    expect(weekObservations({ loggedDays: 5, strengthBeforeKeyRun: Number.NaN })).toEqual([]);
  });

  it("ranks below back-to-back hard days and above neutral notes", () => {
    const rules = weekObservations({ loggedDays: 7, runDays: 4, hardDayPairs: 1, strengthBeforeKeyRun: 2, acuteChronic: 1 }).map((o) => o.rule);
    expect(rules).toEqual(["HARD_DAYS_BACK_TO_BACK", "STRENGTH_BEFORE_KEY_RUN", "LOAD_STEADY"]);
  });
});

describe("trendsObservations — heavy strength days", () => {
  const runs = [
    { date: "2026-12-09", distanceKm: 21, durationS: 6300 },
    { date: "2026-12-13", distanceKm: 20, durationS: 6000 },
    { date: "2026-12-11", distanceKm: 6, durationS: 2100 },
  ];
  it("adds the note when heavy strength days precede long runs, and stays silent without them", () => {
    const withStrength = trendsObservations({ days: [], runs, today, heavyStrengthDays: ["2026-12-08", "2026-12-12"] }).map((o) => o.rule);
    expect(withStrength).toContain("STRENGTH_BEFORE_KEY_RUN");
    expect(trendsObservations({ days: [], runs, today }).map((o) => o.rule)).not.toContain("STRENGTH_BEFORE_KEY_RUN");
  });
});
