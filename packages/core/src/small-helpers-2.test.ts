import { describe, expect, it } from "vitest";
import { isRunLike, warsawOffsetMinutes, type ActivitySport } from "./activity-model";
import { ageInYear } from "./athlete";
import { startOfMonth } from "./calendar";

describe("warsawOffsetMinutes — przełączenia czasu (UE: ostatnia niedziela, 01:00 UTC)", () => {
  it("zima = 60, lato = 120", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 0, 15, 12))).toBe(60);
    expect(warsawOffsetMinutes(Date.UTC(2026, 6, 15, 12))).toBe(120);
    expect(warsawOffsetMinutes(Date.UTC(2026, 11, 31, 23, 59))).toBe(60);
  });

  it("wiosna 2026: 29.03 01:00 UTC to pierwsza chwila czasu letniego", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 2, 29, 0, 59, 59))).toBe(60);
    expect(warsawOffsetMinutes(Date.UTC(2026, 2, 29, 1, 0, 0))).toBe(120);
  });

  it("jesień 2026: 25.10 01:00 UTC to pierwsza chwila czasu zimowego", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 9, 25, 0, 59, 59))).toBe(120);
    expect(warsawOffsetMinutes(Date.UTC(2026, 9, 25, 1, 0, 0))).toBe(60);
  });

  it("rok, w którym ostatnia niedziela marca wypada 31.03 (2024)", () => {
    expect(warsawOffsetMinutes(Date.UTC(2024, 2, 31, 0, 59))).toBe(60);
    expect(warsawOffsetMinutes(Date.UTC(2024, 2, 31, 1, 0))).toBe(120);
  });
});

describe("isRunLike", () => {
  it("bieg, trail, bieżnia, marsz i wędrówka są biegopodobne", () => {
    for (const s of ["run", "trail_run", "treadmill", "walk", "hike"] as ActivitySport[]) expect(isRunLike(s)).toBe(true);
  });
  it("rower, pływanie, siła i inne — nie", () => {
    for (const s of ["ride", "swim", "strength", "other"] as ActivitySport[]) expect(isRunLike(s)).toBe(false);
  });
});

describe("startOfMonth", () => {
  it("zwraca pierwszy dzień miesiąca", () => {
    expect(startOfMonth("2026-11-30")).toBe("2026-11-01");
    expect(startOfMonth("2024-02-29")).toBe("2024-02-01");
    expect(startOfMonth("2026-01-01")).toBe("2026-01-01");
  });
});

describe("ageInYear", () => {
  it("różnica lat", () => {
    expect(ageInYear(1990, 2026)).toBe(36);
    expect(ageInYear(2026, 2026)).toBe(0);
  });
});
