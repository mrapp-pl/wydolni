import { describe, expect, it } from "vitest";
import { annualGoal, goalYearOptions, teamShare } from "./annual-goal";

describe("annualGoal", () => {
  it("1000 km w 2027: ok. 19,2 km tygodniowo, 6,4 km na bieg", () => {
    const r = annualGoal({ goalKm: 1000, year: 2027, today: "2027-01-01" })!;
    expect(r.totalDays).toBe(365);
    expect(r.kmPerWeek).toBe(19.2);
    expect(r.kmPerRun).toBe(6.4);
    expect(r.milestones.map((m) => m.km)).toEqual([250, 500, 750, 1000]);
    expect(r.milestones[3]!.day).toBe("2027-12-31");
  });
  it("rok przestępny ma 366 dni", () => {
    const r = annualGoal({ goalKm: 366, year: 2028, today: "2028-01-01" })!;
    expect(r.totalDays).toBe(366);
    expect(r.kmPerDay).toBe(1);
    expect(r.milestones[1]!.day).toBe("2028-07-01");
  });
  it("przed startem roku: notStarted, plan 0", () => {
    const r = annualGoal({ goalKm: 1000, year: 2027, today: "2026-12-20" })!;
    expect(r.status).toBe("notStarted");
    expect(r.plannedKmToday).toBe(0);
    expect(r.remainingDays).toBe(365);
  });
  it("odchylenie na dziś: za planem i przed planem", () => {
    const behind = annualGoal({ goalKm: 1000, year: 2027, today: "2027-07-02", doneKm: 300 })!;
    expect(behind.status).toBe("behind");
    expect(behind.deltaKm).toBeLessThan(-150);
    expect(behind.requiredKmPerWeek!).toBeGreaterThan(behind.kmPerWeek);
    const ahead = annualGoal({ goalKm: 1000, year: 2027, today: "2027-07-02", doneKm: 700 })!;
    expect(ahead.status).toBe("ahead");
    const on = annualGoal({ goalKm: 1000, year: 2027, today: "2027-07-02", doneKm: 500 })!;
    expect(on.status).toBe("onTrack");
  });
  it("start w środku roku skraca okres", () => {
    const r = annualGoal({ goalKm: 500, year: 2027, startDay: "2027-07-01", today: "2027-07-01" })!;
    expect(r.totalDays).toBe(184);
    expect(r.milestones[0]!.day).toBe("2027-08-15");
  });
  it("przełom roku: po 31.12 brak tempa wymaganego", () => {
    const r = annualGoal({ goalKm: 1000, year: 2027, today: "2028-01-02", doneKm: 900 })!;
    expect(r.remainingDays).toBe(0);
    expect(r.requiredKmPerWeek).toBeNull();
    expect(r.status).toBe("behind");
  });
  it("cel osiągnięty i przekroczony", () => {
    expect(annualGoal({ goalKm: 100, year: 2027, today: "2027-03-01", doneKm: 100 })!.status).toBe("done");
    expect(annualGoal({ goalKm: 100, year: 2027, today: "2027-03-01", doneKm: 120 })!.status).toBe("over");
  });
  it("cel 0, ujemny i ekstremalny", () => {
    expect(annualGoal({ goalKm: 0, year: 2027, today: "2027-01-01" })).toBeNull();
    expect(annualGoal({ goalKm: -5, year: 2027, today: "2027-01-01" })).toBeNull();
    expect(annualGoal({ goalKm: 20000, year: 2027, today: "2027-01-01" })!.extreme).toBe(true);
    expect(annualGoal({ goalKm: 1000, year: 2027, today: "2027-01-01" })!.extreme).toBe(false);
  });
  it("niepoprawne dane → null", () => {
    expect(annualGoal({ goalKm: 1000, year: 2027, today: "2027-13-01" })).toBeNull();
    expect(annualGoal({ goalKm: 1000, year: 2027, startDay: "2026-12-31", today: "2027-01-01" })).toBeNull();
    expect(annualGoal({ goalKm: 1000, year: 2027, today: "2027-01-01", runsPerWeek: 0 })).toBeNull();
    expect(annualGoal({ goalKm: 1000, year: 2027, today: "2027-01-01", doneKm: -1 })).toBeNull();
  });
});

describe("goalYearOptions", () => {
  it("w listopadzie 2026: lata 2026–2028, domyślnie 2026", () => {
    expect(goalYearOptions("2026-11-30")).toEqual({ years: [2026, 2027, 2028], defaultYear: 2026 });
  });
  it("od 1 grudnia domyślnie następny rok", () => {
    expect(goalYearOptions("2026-12-01")!.defaultYear).toBe(2027);
    expect(goalYearOptions("2028-12-31")).toEqual({ years: [2028, 2029, 2030], defaultYear: 2029 });
  });
  it("1 stycznia nowego roku wraca do bieżącego", () => {
    expect(goalYearOptions("2027-01-01")!.defaultYear).toBe(2027);
  });
  it("błędna data → null", () => {
    expect(goalYearOptions("2026-13-01")).toBeNull();
    expect(goalYearOptions("")).toBeNull();
  });
});

describe("teamShare", () => {
  it("dzieli cel i tydzień po równo", () => {
    expect(teamShare(10000, 191.7, 10)).toEqual({ perPersonKm: 1000, perPersonPerWeekKm: 19.2 });
  });
  it("odrzuca pojedynczą osobę i błędne dane", () => {
    expect(teamShare(1000, 19, 1)).toBeNull();
    expect(teamShare(1000, 19, 2.5)).toBeNull();
    expect(teamShare(1000, 19, 1001)).toBeNull();
    expect(teamShare(0, 19, 5)).toBeNull();
    expect(teamShare(1000, NaN, 5)).toBeNull();
  });
});
