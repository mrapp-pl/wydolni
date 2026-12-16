import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { formPredictions, PREDICTION_TREND, predictionTrend, type TrendRun } from "./form-predictions";
import { formatDuration } from "./time";

const today = "2026-12-16";
/** a 10 km run `daysAgo` days before today at the given pace (s/km) */
const run10 = (daysAgo: number, paceS: number, extra: Partial<TrendRun> = {}): TrendRun => ({ date: addDays(today, -daysAgo), distanceKm: 10, durationS: 10 * paceS, ...extra });

describe("predictionTrend (#2188)", () => {
  it("seven points two weeks apart ending today", () => {
    const runs = [0, 14, 28, 42, 56, 70, 84].map((d) => run10(d, 300));
    const tr = predictionTrend(runs, today)!;
    expect(tr.points.map((p) => p.date)).toEqual([84, 70, 56, 42, 28, 14, 0].map((d) => addDays(today, -d)));
  });

  it("each point equals the 'What could I run now?' prediction for that day (same core function)", () => {
    const runs = [0, 10, 20, 30, 40, 50, 60, 70, 80].map((d, i) => run10(d, 310 - i * 2));
    const tr = predictionTrend(runs, today)!;
    expect(tr.points[0]!.seconds["10k"]).toBeNull(); // 84 days ago: every run is later
    for (const p of tr.points) {
      const ten = formPredictions(runs.map((r, i) => ({ id: `r${i}`, local_date: r.date, started_at: "", sport: "run", distance_m: r.distanceKm * 1000, duration_s: r.durationS })), p.date).find((x) => x.target === "10k");
      expect(p.seconds["10k"]).toBe(ten ? Math.round((ten.range.fast + ten.range.slow) / 2) : null);
    }
  });

  it("no leak of later efforts: a fast run today does not change earlier points", () => {
    const base = [14, 28, 42, 56, 70, 84].map((d) => run10(d, 330));
    const without = predictionTrend(base, today)!;
    const withFast = predictionTrend([...base, run10(0, 240)], today)!;
    expect(withFast.points.slice(0, -1)).toEqual(without.points.slice(0, -1));
    expect(withFast.points.at(-1)!.seconds["10k"]!).toBeLessThan(without.points.at(-1)!.seconds["10k"]!);
  });

  it("shows progress from the first to the last known point", () => {
    const runs = [84, 70, 56, 42, 28, 14, 0].map((d, i) => run10(d, 300 - i * 5)); // getting faster
    const ch = predictionTrend(runs, today)!.change["10k"]!;
    expect(ch.points).toBe(7);
    expect(ch.to).toBeLessThan(ch.from);
  });

  it("thin data: fewer than 4 points with a value → null; the 8-week window decides how long a run counts", () => {
    expect(predictionTrend([], today)).toBeNull();
    expect(predictionTrend([run10(0, 300)], today)).toBeNull(); // seen only by today's point
    expect(predictionTrend([run10(0, 300), run10(14, 300)], today)).toBeNull(); // 2 points
    expect(predictionTrend([run10(28, 300)], today)).toBeNull(); // points 28, 14 and 0 days ago → 3
    const four = predictionTrend([run10(42, 300)], today)!; // points 42, 28, 14 and 0 days ago → 4
    expect(four.change["10k"]).toMatchObject({ points: 4 });
    expect(four.points.slice(0, 3).every((p) => p.seconds["10k"] === null)).toBe(true);
  });

  it("Strava runs and short runs are never used", () => {
    expect(predictionTrend([0, 14, 28, 42, 56].map((d) => run10(d, 300, { source: "strava" })), today)).toBeNull();
    expect(predictionTrend([0, 14, 28, 42, 56].map((d) => ({ date: addDays(today, -d), distanceKm: 2, durationS: 600 })), today)).toBeNull();
  });

  it("values are whole seconds and format through the shared helper (never 4:60)", () => {
    const tr = predictionTrend([0, 14, 28, 42, 56, 70, 84].map((d) => run10(d, 299.7)), today)!;
    for (const p of tr.points) {
      const s = p.seconds["5k"];
      if (s === null) continue;
      expect(Number.isInteger(s)).toBe(true);
      expect(formatDuration(s)).toMatch(/^\d+:[0-5]\d$/);
    }
  });

  it("keeps the rules in one object", () => {
    expect(PREDICTION_TREND).toMatchObject({ points: 7, stepDays: 14, minPoints: 4 });
  });
});
