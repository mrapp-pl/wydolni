import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { generateBlock } from "./generator";
import { BASE_PLAN_PAGES as PLAN_PAGES } from "./plan-page";
import { planStartsForRace, raceWeekMonday } from "./plan-start";

describe("planStartsForRace", () => {
  it("returns Mondays for every plan; the longest plan starts earliest", () => {
    const rows = planStartsForRace("2027-04-18", "2026-12-02", PLAN_PAGES)!;
    expect(rows.map((r) => r.slug)).toEqual(PLAN_PAGES.map((p) => p.slug));
    for (const r of rows) expect(new Date(`${r.firstMonday}T00:00:00Z`).getUTCDay()).toBe(1);
    const starts = rows.map((r) => r.firstMonday);
    expect([...starts].sort().reverse()).toEqual(starts);
  });

  it("agrees with the generator: planned weeks equal N on the first Monday and N - 1 a day later", () => {
    for (const raceDate of ["2027-04-18", "2027-04-19", "2027-04-20", "2027-02-14"]) {
      for (const spec of PLAN_PAGES) {
        const info = planStartsForRace(raceDate, "2026-10-01", PLAN_PAGES)!.find((r) => r.slug === spec.slug)!;
        const gen = (today: string) =>
          generateBlock({
            race: { date: raceDate, distanceKm: spec.distanceKm, name: "Start", priority: "A" },
            today,
            level: spec.level,
            baseWeeklyKm: spec.baseWeeklyKm,
            daysPerWeek: spec.daysPerWeek,
          }).weeks.length;
        expect(gen(info.firstMonday), `${raceDate} ${spec.slug}`).toBe(spec.weeks);
        expect(gen(addDays(info.firstMonday, 1)), `${raceDate} ${spec.slug}`).toBe(spec.weeks - 1);
      }
    }
  });

  it("crosses the year boundary", () => {
    const marathon = planStartsForRace("2027-02-14", "2026-10-01", PLAN_PAGES)!.find((r) => r.slug === "maraton")!;
    expect(marathon.firstMonday.startsWith("2026-")).toBe(true);
    const fiveK = planStartsForRace("2027-01-10", "2026-12-02", PLAN_PAGES)!.find((r) => r.slug === "5-km")!;
    expect(fiveK.firstMonday.startsWith("2026-")).toBe(true);
  });

  it("marks plans that no longer fit and handles the start day itself", () => {
    // race on Sunday 2027-04-18 -> race Monday 2027-04-12; 10 km plan (12 weeks) starts 2027-01-25
    const [, tenK] = planStartsForRace("2027-04-18", "2027-01-25", PLAN_PAGES)!;
    expect(tenK!.firstMonday).toBe("2027-01-25");
    expect(tenK!.fits).toBe(true);
    expect(planStartsForRace("2027-04-18", "2027-01-26", PLAN_PAGES)![1]!.fits).toBe(false);
  });

  it("returns null for past, same-day or invalid dates", () => {
    expect(planStartsForRace("2026-12-01", "2026-12-02", PLAN_PAGES)).toBeNull();
    expect(planStartsForRace("2026-12-02", "2026-12-02", PLAN_PAGES)).toBeNull();
    expect(planStartsForRace("2027-02-30", "2026-12-02", PLAN_PAGES)).toBeNull();
    expect(planStartsForRace("", "2026-12-02", PLAN_PAGES)).toBeNull();
  });
});

describe("raceWeekMonday", () => {
  it("uses the previous week for a Monday or Tuesday race and the race's own week otherwise", () => {
    const expected: Record<string, string> = {
      "2027-04-12": "2027-04-05", // Monday
      "2027-04-13": "2027-04-05", // Tuesday
      "2027-04-14": "2027-04-12", // Wednesday
      "2027-04-15": "2027-04-12", // Thursday
      "2027-04-16": "2027-04-12", // Friday
      "2027-04-17": "2027-04-12", // Saturday
      "2027-04-18": "2027-04-12", // Sunday
    };
    for (const [race, monday] of Object.entries(expected)) expect(raceWeekMonday(race), race).toBe(monday);
  });

  it("crosses the year boundary", () => {
    expect(raceWeekMonday("2027-01-01")).toBe("2026-12-28"); // Friday
    expect(raceWeekMonday("2027-01-04")).toBe("2026-12-28"); // Monday
    expect(raceWeekMonday("2027-01-05")).toBe("2026-12-28"); // Tuesday
  });

  it("is always a Monday within 13 days before the race date, never after it", () => {
    let day = "2026-12-20";
    for (let i = 0; i < 60; i++, day = addDays(day, 1)) {
      const monday = raceWeekMonday(day);
      expect(new Date(`${monday}T00:00:00Z`).getUTCDay(), day).toBe(1);
      expect(monday <= day, day).toBe(true);
      expect(addDays(monday, 13) >= day, day).toBe(true);
    }
  });
});
