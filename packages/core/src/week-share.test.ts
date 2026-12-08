import { describe, expect, it } from "vitest";
import type { WeekRecap } from "./week-recap";
import { raceCountdownShareText, WEEK_SHARE_FIELDS, weekShareCard, weekShareText, type WeekShareCard } from "./week-share";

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

describe("weekShareText", () => {
  const card = (over: Partial<WeekShareCard> = {}): WeekShareCard => ({ weekStart: "2026-11-23", km: "32,5", sessions: 4, longestKm: "14", streakWeeks: 5, ...over });

  it("składa zdanie z liczb tygodnia i serii", () => {
    expect(weekShareText(card())).toBe("Mój tydzień biegowy: 4 treningi, 32,5 km, najdłuższy bieg 14 km, 5 tygodni biegania z rzędu.");
  });

  it("pomija brakujące pola i odmienia po polsku", () => {
    expect(weekShareText(card({ sessions: 1, longestKm: null, streakWeeks: null }))).toBe("Mój tydzień biegowy: 1 trening, 32,5 km.");
    expect(weekShareText(card({ sessions: 5, longestKm: null, streakWeeks: 2 }))).toBe("Mój tydzień biegowy: 5 treningów, 32,5 km, 2 tygodnie biegania z rzędu.");
  });

  it("nie zawiera linku ani danych zdrowotnych", () => {
    expect(weekShareText(card())).not.toMatch(/https?:|www\.|tętno|kcal|kg|HRV/i);
  });
});

describe("raceCountdownShareText", () => {
  it("odmienia dni", () => {
    expect(raceCountdownShareText(1)).toBe("Do mojego startu zostało 1 dzień.");
    expect(raceCountdownShareText(23)).toBe("Do mojego startu zostało 23 dni.");
  });

  it("obsługuje dzień startu i przeszłość", () => {
    expect(raceCountdownShareText(0)).toBe("Dziś mój start!");
    expect(raceCountdownShareText(-3)).toBeNull();
    expect(raceCountdownShareText(1.5)).toBeNull();
  });
});
