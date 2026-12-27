import { describe, expect, it } from "vitest";
import { addDays, dayRange, daysBetween, isDay, localDay, mealDayChoices, parseMealDay, withoutOpenDay } from "./local-day";

describe("localDay", () => {
  it("dzień w Warszawie, nie w UTC (23:30 UTC = już następny dzień)", () => {
    expect(localDay(new Date("2026-11-02T23:30:00Z"))).toBe("2026-11-03");
    expect(localDay(new Date("2026-11-02T22:59:00Z"))).toBe("2026-11-02");
  });

  it("czas letni: UTC+2", () => {
    expect(localDay(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
    expect(localDay(new Date("2026-07-01T21:30:00Z"))).toBe("2026-07-01");
  });
});

describe("arytmetyka dni", () => {
  it("addDays przez granice miesięcy, lat i zmianę czasu", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(() => addDays("2026-13-01x", 1)).toThrow();
  });

  it("daysBetween i dayRange", () => {
    expect(daysBetween("2026-10-26", "2026-11-02")).toBe(7);
    expect(dayRange("2026-11-02", 3)).toEqual(["2026-10-31", "2026-11-01", "2026-11-02"]);
    expect(dayRange("2026-11-02", 0)).toEqual([]);
  });

  it("isDay sprawdza zakres", () => {
    expect(isDay("2026-11-02")).toBe(true);
    expect(isDay("2026-02-31")).toBe(false);
    expect(isDay("2026-11-2")).toBe(false);
  });
});

describe("dzień posiłku (przeniesienie wpisu)", () => {
  it("mealDayChoices: dziś, wczoraj, przedwczoraj — także przez granicę roku", () => {
    expect(mealDayChoices("2026-11-02")).toEqual([
      { offset: 0, day: "2026-11-02" },
      { offset: -1, day: "2026-11-01" },
      { offset: -2, day: "2026-10-31" },
    ]);
    expect(mealDayChoices("2027-01-01").map((c) => c.day)).toEqual(["2027-01-01", "2026-12-31", "2026-12-30"]);
  });

  it("parseMealDay: poprawna data (z białymi znakami) przechodzi, reszta to null", () => {
    expect(parseMealDay("2026-11-02")).toBe("2026-11-02");
    expect(parseMealDay(" 2026-11-02 ")).toBe("2026-11-02");
    expect(parseMealDay("")).toBeNull();
    expect(parseMealDay("2026-02-31")).toBeNull();
    expect(parseMealDay("2026-2-3")).toBeNull();
    expect(parseMealDay("jutro")).toBeNull();
  });
});

describe("withoutOpenDay", () => {
  it("drops only today's growing counts and keeps the other fields and days", () => {
    const days = [
      { day: "2026-12-22", weightKg: 65, intakeKcal: 2400, steps: 9000 },
      { day: "2026-12-23", weightKg: 64.8, intakeKcal: 400, steps: 900 },
    ];
    expect(withoutOpenDay(days, "2026-12-23")).toEqual([days[0], { day: "2026-12-23", weightKg: 64.8, intakeKcal: null, steps: null }]);
    expect(withoutOpenDay(days, null)).toEqual(days);
  });
});
