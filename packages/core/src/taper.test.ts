import { describe, expect, it } from "vitest";
import type { Level } from "./catalog";
import { TAPER_LENGTH_GUIDE, TAPER_SHARES, raceTaperCard, taperPlan, taperPreview } from "./taper";

describe("taperPlan", () => {
  it("3 tygodnie: 80/60/40% szczytu wstecz od startu", () => {
    const p = taperPlan(60, 3, "B");
    expect(p.weeks.map((w) => w.km)).toEqual([48, 36, 24]);
    expect(p.weeks.map((w) => w.weeksBeforeRace)).toEqual([2, 1, 0]);
    expect(p.weeks.map((w) => w.share)).toEqual([0.8, 0.6, 0.4]);
  });

  it("start za < 3 tygodnie: tylko ostatnie tygodnie", () => {
    expect(taperPlan(50, 2, "B").weeks.map((w) => w.km)).toEqual([30, 20]);
    expect(taperPlan(50, 1, "B").weeks.map((w) => w.km)).toEqual([20]);
    expect(taperPlan(50, 0, "B").weeks).toEqual([]);
  });

  it("start za więcej niż 3 tygodnie: taper nie dłuższy niż 3 tygodnie", () => {
    expect(taperPlan(50, 8, "C").weeks).toHaveLength(3);
  });

  it("zero naruszeń rules.ts dla poziomów A/B/C", () => {
    for (const level of ["A", "B", "C"] as Level[]) {
      for (const weeks of [1, 2, 3]) {
        expect(taperPlan(level === "A" ? 35 : level === "B" ? 55 : 70, weeks, level).violations).toEqual([]);
      }
    }
  });

  it("jest deterministyczny", () => {
    expect(taperPlan(42.5, 3, "A")).toEqual(taperPlan(42.5, 3, "A"));
  });

  it("zły szczyt lub NaN → pusty plan", () => {
    expect(taperPlan(0, 3, "B").weeks).toEqual([]);
    expect(taperPlan(-5, 3, "B").weeks).toEqual([]);
    expect(taperPlan(50, Number.NaN, "B").weeks).toEqual([]);
    expect(taperPlan(Number.NaN, 3, "B").weeks).toEqual([]);
  });
});

describe("taperPreview", () => {
  const race = "2026-12-27"; // niedziela
  const day = (d: string, km: number | null, raceId: string | null = null) => ({ day: d, planned_distance_m: km === null ? null : km * 1000, race_id: raceId });
  // tydzień 3 (szczyt): 21–27 XI → km 50; tydzień 2: 28 XI–4 XII → 40
  const days = [day("2026-11-25", 30), day("2026-11-27", 20), day("2026-12-02", 40), day("2026-12-27", 42, "r1")];

  it("szczyt z planu, tygodnie taperu i km planu obok", () => {
    const p = taperPreview({ raceDate: race, today: "2026-11-30", days, level: "B" });
    expect(p).not.toBeNull();
    expect(p!.peakKm).toBe(50);
    expect(p!.weeks.map((w) => w.km)).toEqual([40, 30, 20]);
    expect(p!.weeks.map((w) => w.planKm)).toEqual([0, 0, 0]);
    expect(p!.weeks.map((w) => w.weeksBeforeRace)).toEqual([2, 1, 0]);
  });

  it("km planu w tygodniach taperu nie liczą dnia startu", () => {
    const p = taperPreview({ raceDate: race, today: "2026-11-30", days: [...days, day("2026-12-24", 15)], level: "B" });
    expect(p!.weeks.at(-1)!.planKm).toBe(15);
  });

  it("ukryty, gdy start bliżej niż 3 tygodnie", () => {
    expect(taperPreview({ raceDate: race, today: "2026-12-07", days, level: "B" })).toBeNull();
  });

  it("ukryty bez szczytu w planie albo po starcie", () => {
    expect(taperPreview({ raceDate: race, today: "2026-11-30", days: [], level: "B" })).toBeNull();
    expect(taperPreview({ raceDate: race, today: "2026-12-30", days, level: "B" })).toBeNull();
  });
});

describe("raceTaperCard", () => {
  const day = (d: string, km: number) => ({ day: d, planned_distance_m: km * 1000, race_id: null });
  const base = { finished: false, raceDate: "2026-12-27", today: "2026-11-30", days: [day("2026-12-02", 40)], level: "B" as Level };

  it("shows for an unfinished A race with a plan peak", () => {
    expect(raceTaperCard({ ...base, priority: "A" })).not.toBeNull();
  });

  it("hidden for other priorities, finished races and missing priority", () => {
    expect(raceTaperCard({ ...base, priority: "B" })).toBeNull();
    expect(raceTaperCard({ ...base, priority: null })).toBeNull();
    expect(raceTaperCard({ ...base, priority: "A", finished: true })).toBeNull();
  });

  it("hidden inside the taper window or with no plan", () => {
    expect(raceTaperCard({ ...base, priority: "A", today: "2026-12-10" })).toBeNull();
    expect(raceTaperCard({ ...base, priority: "A", days: [] })).toBeNull();
  });
});

describe("TAPER_LENGTH_GUIDE", () => {
  it("rośnie wraz z dystansem i nie przekracza trzech tygodni taperu z TAPER_SHARES", () => {
    for (let i = 0; i < TAPER_LENGTH_GUIDE.length; i++) {
      const g = TAPER_LENGTH_GUIDE[i]!;
      expect(g.minDays).toBeLessThan(g.maxDays);
      expect(g.maxDays).toBeLessThanOrEqual(TAPER_SHARES.length * 7);
      if (i > 0) expect(g.maxDays).toBeGreaterThan(TAPER_LENGTH_GUIDE[i - 1]!.maxDays);
    }
  });
});
