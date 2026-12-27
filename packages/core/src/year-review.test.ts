import { describe, expect, it } from "vitest";
import type { RecordActivity } from "./records";
import { defaultReviewYear, reviewYears, yearPromoYear, yearRecords, yearReview, type YearActivity } from "./year-review";

const act = (date: string, km: number, min: number, extra: Partial<YearActivity> = {}): YearActivity => ({
  date,
  run: true,
  distanceKm: km,
  durationS: min * 60,
  elevationGainM: null,
  source: "manual",
  ...extra,
});

describe("yearReview", () => {
  const data = [
    act("2025-06-01", 10, 60),
    act("2026-01-05", 8, 48, { elevationGainM: 40 }),
    act("2026-01-12", 10, 60),
    act("2026-01-19", 21.1, 120),
    act("2026-03-03", 12, 70),
    act("2026-03-03", 0, 45, { run: false }),
    act("2026-03-10", 6, 36),
    act("2026-05-05", 30, 200, { source: "strava" }),
  ];

  it("liczby roku: km tylko z biegów, godziny ze wszystkich, bez Stravy", () => {
    const r = yearReview(data, 2026);
    expect(r).toMatchObject({
      year: 2026,
      sessions: 6,
      runs: 5,
      runKm: 57.1,
      hours: 6.3,
      elevationM: 40,
      activeDays: 5,
      longestRun: { km: 21.1, date: "2026-01-19", id: null },
      bestMonth: { month: 1, km: 39.1 },
      longestWeekStreak: 3,
      previousRunKm: 10,
    });
    expect(r.previousMonthlyKm?.[5]).toBe(10);
    expect(r.previousMonthlyKm).toHaveLength(12);
    expect(r.monthlyKm[2]).toBe(18);
    expect(r.monthlyKm[4]).toBe(0);
    expect(r.biggestClimb).toEqual({ gainM: 40, date: "2026-01-05", id: null });
    expect(r.previousElevationM).toBeNull(); // 2025 has no elevation data
  });

  it("najbardziej pagórkowaty bieg roku (#2223): największe przewyższenie, remis = wcześniejszy, bez Stravy i nie-biegów", () => {
    const r = yearReview(
      [
        act("2026-04-01", 10, 60, { elevationGainM: 320.4, id: "a" }),
        act("2026-02-01", 12, 70, { elevationGainM: 320.4, id: "b" }),
        act("2026-05-01", 8, 50, { elevationGainM: 900, source: "strava", id: "s" }),
        act("2026-06-01", 0, 90, { run: false, elevationGainM: 1500, id: "bike" }),
        act("2025-09-01", 20, 150, { elevationGainM: 2000, id: "old" }),
      ],
      2026,
    );
    expect(r.biggestClimb).toEqual({ gainM: 320, date: "2026-02-01", id: "b" });
    expect(yearReview([act("2026-04-01", 10, 60)], 2026).biggestClimb).toBeNull();
  });

  it("najdłuższy bieg niesie id wpisu do otwarcia (#2226), null bez id", () => {
    const r = yearReview([act("2026-03-01", 10, 60, { id: "short" }), act("2026-03-08", 21, 120, { id: "long" })], 2026);
    expect(r.longestRun).toEqual({ km: 21, date: "2026-03-08", id: "long" });
    expect(yearReview([act("2026-03-08", 21, 120)], 2026).longestRun?.id).toBeNull();
  });

  it("przewyższenie rok wcześniej (#2246): wszystkie sporty z danymi, bez Stravy", () => {
    const r = yearReview(
      [
        act("2025-03-01", 10, 60, { elevationGainM: 250.4 }),
        act("2025-07-01", 0, 120, { run: false, elevationGainM: 900 }),
        act("2025-08-01", 10, 60, { elevationGainM: 5000, source: "strava" }),
        act("2025-09-01", 10, 60),
        act("2026-02-01", 10, 60, { elevationGainM: 2000 }),
      ],
      2026,
    );
    expect(r.previousElevationM).toBe(1150);
    expect(r.elevationM).toBe(2000);
  });

  it("rok wcześniej bez metrów w górę (same bieżnie z zerem) → null, nie „+2000 m wobec 2025”", () => {
    const flat = [act("2025-03-01", 10, 60, { elevationGainM: 0 }), act("2025-04-01", 10, 60, { elevationGainM: Number.NaN })];
    const r = yearReview([...flat, act("2026-02-01", 10, 60, { elevationGainM: 2000 }), act("2026-02-02", 10, 60, { elevationGainM: Number.NaN })], 2026);
    expect(r.previousElevationM).toBeNull();
    expect(r.elevationM).toBe(2000);
  });

  it("pusty rok i lata do wyboru (bez lat tylko ze Stravy)", () => {
    expect(yearReview(data, 2024)).toMatchObject({ sessions: 0, runKm: 0, longestRun: null, biggestClimb: null, previousElevationM: null, bestMonth: null, longestWeekStreak: 0, previousRunKm: null, previousMonthlyKm: null });
    expect(reviewYears([...data, act("2023-02-02", 5, 30, { source: "strava" })])).toEqual([2026, 2025]);
  });

  it("w styczniu domyślnie poprzedni rok", () => {
    expect(defaultReviewYear("2027-01-10")).toBe(2026);
    expect(defaultReviewYear("2026-11-16")).toBe(2026);
  });
});

describe("yearRecords", () => {
  const run = (id: string, date: string, km: number, min: number, source = "manual"): RecordActivity => ({
    id,
    local_date: date,
    started_at: `${date}T07:00:00.000Z`,
    sport: "run",
    distance_m: km * 1000,
    duration_s: min * 60,
    source,
  });

  it("liczy rekordy tylko z danego roku (przełom roku)", () => {
    const all = [run("a", "2025-12-31", 10, 45), run("b", "2026-01-01", 10, 50), run("c", "2026-06-01", 5, 24)];
    const r = yearRecords(all, 2026);
    expect(r.distances.find((d) => d.id === "10k")?.activityId).toBe("b");
    expect(r.distances.find((d) => d.id === "5k")?.activityId).toBe("c");
  });

  it("pusty rok → brak rekordów; Strava pomijana", () => {
    expect(yearRecords([run("s", "2026-02-01", 10, 40, "strava")], 2026).distances).toEqual([]);
    expect(yearRecords([], 2026).longest).toBeNull();
  });
});

describe("yearPromoYear", () => {
  it("shows in December for the current year when it has a run", () => {
    expect(yearPromoYear("2026-12-08", [act("2026-03-01", 5, 30)])).toBe(2026);
  });
  it("shows in January for the previous year", () => {
    expect(yearPromoYear("2027-01-03", [act("2026-12-30", 5, 30)])).toBe(2026);
  });
  it("hidden outside December and January", () => {
    expect(yearPromoYear("2026-07-01", [act("2026-03-01", 5, 30)])).toBeNull();
  });
  it("hidden without runs in the review year, or when the only runs are from Strava", () => {
    expect(yearPromoYear("2026-12-08", [])).toBeNull();
    expect(yearPromoYear("2026-12-08", [act("2025-03-01", 5, 30)])).toBeNull();
    expect(yearPromoYear("2026-12-08", [act("2026-03-01", 5, 30, { source: "strava" })])).toBeNull();
    expect(yearPromoYear("2026-12-08", [act("2026-03-01", 5, 30, { run: false })])).toBeNull();
  });
});
