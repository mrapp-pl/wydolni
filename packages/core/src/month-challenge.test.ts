import { describe, expect, it } from "vitest";
import { defaultChallengeMonth, monthDate, monthlyChallengePlan } from "./month-challenge";

describe("monthlyChallengePlan", () => {
  it("styczeń (31 dni): 100 km, 4 biegi/tydz. → ~18 biegów, 6 tygodni kalendarzowych", () => {
    const p = monthlyChallengePlan({ goalKm: 100, month: "2027-01-15", runsPerWeek: 4 })!;
    expect(p.daysInMonth).toBe(31);
    expect(p.totalRuns).toBe(18);
    expect(p.kmPerDay).toBeCloseTo(100 / 31, 6);
    expect(p.kmPerWeek).toBeCloseTo(22.58, 2);
    expect(p.weeks[0]).toMatchObject({ from: "2027-01-01", to: "2027-01-03", days: 3 });
    expect(p.weeks.at(-1)).toMatchObject({ to: "2027-01-31" });
    expect(p.weeks.reduce((a, w) => a + w.days, 0)).toBe(31);
    expect(p.weeks.reduce((a, w) => a + w.runs, 0)).toBe(18);
    expect(p.weeks.reduce((a, w) => a + w.km, 0)).toBeCloseTo(100, 9);
  });

  it("luty: 28 dni w 2027, 29 w 2028", () => {
    expect(monthlyChallengePlan({ goalKm: 60, month: "2027-02-01", runsPerWeek: 3 })!.daysInMonth).toBe(28);
    const leap = monthlyChallengePlan({ goalKm: 60, month: "2028-02-01", runsPerWeek: 3 })!;
    expect(leap.daysInMonth).toBe(29);
    expect(leap.weeks.reduce((a, w) => a + w.days, 0)).toBe(29);
  });

  it("jeden bieg w tygodniu w lutym: 4 biegi, każdy pełny tydzień dostaje jeden", () => {
    const p = monthlyChallengePlan({ goalKm: 40, month: "2027-02-10", runsPerWeek: 1 })!;
    expect(p.totalRuns).toBe(4);
    expect(p.kmPerRun).toBe(10);
  });

  it("odrzuca niepoprawne dane", () => {
    expect(monthlyChallengePlan({ goalKm: 0, month: "2027-01-01", runsPerWeek: 3 })).toBeNull();
    expect(monthlyChallengePlan({ goalKm: 100, month: "2027-01-01", runsPerWeek: 0 })).toBeNull();
    expect(monthlyChallengePlan({ goalKm: 100, month: "2027-01-01", runsPerWeek: 2.5 })).toBeNull();
    expect(monthlyChallengePlan({ goalKm: 100, month: "nie-data", runsPerWeek: 3 })).toBeNull();
    expect(monthlyChallengePlan({ goalKm: Number.NaN, month: "2027-01-01", runsPerWeek: 3 })).toBeNull();
  });
});

describe("monthDate — najbliższe wystąpienie miesiąca", () => {
  it("bieżący i przyszłe miesiące zostają w tym roku", () => {
    expect(monthDate(12, "2026-11-30")).toBe("2026-12-01");
    expect(monthDate(11, "2026-11-30")).toBe("2026-11-01");
  });
  it("miniony miesiąc przechodzi na następny rok (styczeń w grudniu)", () => {
    expect(monthDate(1, "2026-12-05")).toBe("2027-01-01");
    expect(monthDate(2, "2026-11-30")).toBe("2027-02-01");
  });
});

describe("defaultChallengeMonth", () => {
  it("do 20. dnia włącznie zostaje bieżący miesiąc", () => {
    expect(defaultChallengeMonth("2026-03-20")).toBe(3);
  });
  it("od 21. dnia bierze następny miesiąc", () => {
    expect(defaultChallengeMonth("2026-03-21")).toBe(4);
  });
  it("grudzień po 20. → styczeń", () => {
    expect(defaultChallengeMonth("2026-12-21")).toBe(1);
    expect(monthDate(defaultChallengeMonth("2026-12-21"), "2026-12-21")).toBe("2027-01-01");
  });
});
