import { describe, expect, it } from "vitest";
import { COURSE_VS_TRAINING, courseVsTrainingClimb, type ClimbRun } from "./course-vs-training";

const TODAY = "2026-12-16";
const run = (date: string, km: number, gain: number | null, extra: Partial<ClimbRun> = {}): ClimbRun => ({ date, distanceKm: km, elevationGainM: gain, sport: "run", ...extra });

describe("courseVsTrainingClimb (#2222)", () => {
  const runs = [run("2026-12-14", 10, 60), run("2026-12-10", 8, 160), run("2026-12-01", 20, 80), run("2026-11-20", 12, null)];

  it("course m/km next to the average (weighted by km) and the hilliest run of the last 8 weeks", () => {
    // course 21.1 km, 380 m → 18.0 m/km; runs: 300 m over 38 km → 7.9 m/km; max 160/8 = 20 m/km
    expect(courseVsTrainingClimb({ distanceKm: 21.1, gainM: 380 }, runs, TODAY)).toEqual({ coursePerKm: 18, avgPerKm: 7.9, maxPerKm: 20, runs: 3 });
  });

  it("needs a course climb and enough runs with elevation data", () => {
    expect(courseVsTrainingClimb({ distanceKm: 21.1, gainM: null }, runs, TODAY)).toBeNull();
    expect(courseVsTrainingClimb({ distanceKm: 21.1, gainM: 380 }, runs.slice(0, COURSE_VS_TRAINING.minRuns - 1), TODAY)).toBeNull();
  });

  it("leaves out old runs, future runs, Strava rows and non-running sports", () => {
    const extra = [
      run("2026-10-01", 10, 900),
      run("2026-12-20", 10, 900),
      run("2026-12-12", 10, 900, { source: "strava" }),
      run("2026-12-11", 40, 2000, { sport: "ride" }),
    ];
    expect(courseVsTrainingClimb({ distanceKm: 21.1, gainM: 380 }, [...runs, ...extra], TODAY)).toMatchObject({ avgPerKm: 7.9, maxPerKm: 20, runs: 3 });
  });
});
