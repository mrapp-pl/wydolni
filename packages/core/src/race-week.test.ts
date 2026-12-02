import { describe, expect, it } from "vitest";
import { parseRaceDate, raceWeekPlan, RACE_WEEK_DAYS } from "./race-week";

describe("parseRaceDate", () => {
  it("accepts ISO and Polish formats", () => {
    expect(parseRaceDate("2027-04-18")).toBe("2027-04-18");
    expect(parseRaceDate("18.04.2027")).toBe("2027-04-18");
    expect(parseRaceDate("1.4.2027")).toBe("2027-04-01");
    expect(parseRaceDate(" 2027-4-8 ")).toBe("2027-04-08");
  });
  it("rejects invalid and non-existing dates", () => {
    for (const bad of ["", "abc", "2027-02-30", "31.04.2027", "2027-13-01", "18.04.27"]) expect(parseRaceDate(bad)).toBeNull();
  });
});

describe("raceWeekPlan", () => {
  it("builds 8 days from −7 to 0 ending on race day", () => {
    const plan = raceWeekPlan("2027-04-18", "2027-04-01")!;
    expect(plan.days).toHaveLength(RACE_WEEK_DAYS);
    expect(plan.days.map((d) => d.daysBefore)).toEqual([7, 6, 5, 4, 3, 2, 1, 0]);
    expect(plan.days[0]!.date).toBe("2027-04-11");
    expect(plan.days[7]!.date).toBe("2027-04-18");
    expect(plan.days[7]!.task).toBe("race");
    expect(plan.daysUntil).toBe(17);
  });
  it("gives ISO weekdays (2027-04-18 is a Sunday)", () => {
    const plan = raceWeekPlan("2027-04-18", "2027-04-18")!;
    expect(plan.days[7]!.weekday).toBe(7);
    expect(plan.days[0]!.weekday).toBe(7);
    expect(plan.days[1]!.weekday).toBe(1);
    expect(plan.daysUntil).toBe(0);
  });
  it("keeps dates continuous across the DST change (2027-03-28, Warsaw)", () => {
    const plan = raceWeekPlan("2027-03-30", "2027-03-20")!;
    expect(plan.days.map((d) => d.date)).toEqual([
      "2027-03-23", "2027-03-24", "2027-03-25", "2027-03-26", "2027-03-27", "2027-03-28", "2027-03-29", "2027-03-30",
    ]);
  });
  it("crosses month and year boundaries", () => {
    const plan = raceWeekPlan("2027-01-03", "2026-12-30")!;
    expect(plan.days[0]!.date).toBe("2026-12-27");
    expect(plan.days[5]!.date).toBe("2027-01-01");
  });
  it("reports a negative daysUntil for a past race", () => {
    expect(raceWeekPlan("2027-04-18", "2027-04-20")!.daysUntil).toBe(-2);
  });
  it("returns null for invalid dates", () => {
    expect(raceWeekPlan("2027-02-30", "2027-01-01")).toBeNull();
    expect(raceWeekPlan("2027-04-18", "nope")).toBeNull();
  });
});
