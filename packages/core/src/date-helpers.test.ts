import { describe, expect, it } from "vitest";
import { isRunLike, warsawOffsetMinutes, type ActivitySport } from "./activity-model";
import { ageInYear } from "./athlete";
import { startOfMonth } from "./calendar";

describe("startOfMonth", () => {
  it("zwraca pierwszy dzień miesiąca z tej samej daty", () => {
    expect(startOfMonth("2026-11-30")).toBe("2026-11-01");
    expect(startOfMonth("2024-02-29")).toBe("2024-02-01");
    expect(startOfMonth("2026-01-01")).toBe("2026-01-01");
  });
});

describe("ageInYear", () => {
  it("liczy wiek jako różnicę lat", () => {
    expect(ageInYear(1990, 2026)).toBe(36);
    expect(ageInYear(2026, 2026)).toBe(0);
  });
});

describe("isRunLike", () => {
  it("uznaje bieg, bieg w terenie, bieżnię, marsz i wędrówkę za bieganie", () => {
    const yes: ActivitySport[] = ["run", "trail_run", "treadmill", "walk", "hike"];
    for (const sport of yes) expect(isRunLike(sport)).toBe(true);
  });

  it("nie liczy rowerów, pływania, siły i innych", () => {
    const no: ActivitySport[] = ["ride", "swim", "strength", "other"];
    for (const sport of no) expect(isRunLike(sport)).toBe(false);
  });
});

describe("warsawOffsetMinutes", () => {
  it("zimą daje 60, latem 120", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 0, 15, 12))).toBe(60);
    expect(warsawOffsetMinutes(Date.UTC(2026, 6, 15, 12))).toBe(120);
    expect(warsawOffsetMinutes(Date.UTC(2026, 11, 31, 23))).toBe(60);
  });

  it("przełącza czas w ostatnią niedzielę marca o 01:00 UTC (2026-03-29)", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 2, 29, 0, 59, 59))).toBe(60);
    expect(warsawOffsetMinutes(Date.UTC(2026, 2, 29, 1, 0, 0))).toBe(120);
  });

  it("wraca na zimowy w ostatnią niedzielę października o 01:00 UTC (2026-10-25)", () => {
    expect(warsawOffsetMinutes(Date.UTC(2026, 9, 25, 0, 59, 59))).toBe(120);
    expect(warsawOffsetMinutes(Date.UTC(2026, 9, 25, 1, 0, 0))).toBe(60);
  });
});
