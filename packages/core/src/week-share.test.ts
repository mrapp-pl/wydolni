import { describe, expect, it } from "vitest";
import type { WeekRecap } from "./week-recap";
import { WEEK_SHARE_FIELDS, weekShareCard } from "./week-share";

const recap = (over: Partial<WeekRecap> = {}): WeekRecap => ({
  weekStart: "2026-11-23",
  doneKm: 32.46,
  plannedKm: 30,
  doneSessions: 4,
  plannedSessions: 4,
  compliancePct: 100,
  longestKm: 14.04,
  previousKm: 28,
  statuses: [],
  ...over,
});

describe("weekShareCard", () => {
  it("składa kartę z liczb tygodnia (przecinek, jedno miejsce po przecinku)", () => {
    expect(weekShareCard(recap(), 5)).toEqual({ weekStart: "2026-11-23", km: "32,5", sessions: 4, longestKm: "14", streakWeeks: 5 });
  });

  it("zawiera wyłącznie dozwolone pola — bez zdrowia, mapy i zgodności z planem", () => {
    const card = weekShareCard(recap(), 3)!;
    expect(Object.keys(card).sort()).toEqual([...WEEK_SHARE_FIELDS].sort());
    for (const forbidden of ["hr", "rhr", "hrv", "sleep", "weight", "calories", "route", "map", "compliancePct", "source"]) {
      expect(Object.keys(card)).not.toContain(forbidden);
    }
  });

  it("brak treningu w tygodniu → brak karty", () => {
    expect(weekShareCard(recap({ doneSessions: 0, doneKm: 0 }), 4)).toBeNull();
    expect(weekShareCard(recap({ doneSessions: 2, doneKm: 0 }), 4)).toBeNull();
  });

  it("seria krótsza niż 2 tygodnie i najdłuższy bieg 0 → null", () => {
    expect(weekShareCard(recap({ longestKm: 0 }), 1)).toMatchObject({ longestKm: null, streakWeeks: null });
    expect(weekShareCard(recap(), Number.NaN)!.streakWeeks).toBeNull();
  });
});
