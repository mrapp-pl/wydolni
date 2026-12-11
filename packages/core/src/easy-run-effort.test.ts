import { describe, expect, it } from "vitest";
import { type EffortRun, easyRunEffort } from "./easy-run-effort";

const TODAY = "2026-12-08";
// 6 km in 36 min = 6:00/km
const run = (date: string, rpe: number | null, over: Partial<EffortRun> = {}): EffortRun => ({ date, rpe, easy: true, distanceKm: 6, durationS: 2160, ...over });
const baseline = (rpe: number) => ["2026-11-01", "2026-11-08", "2026-11-15", "2026-11-22", "2026-11-26"].map((d) => run(d, rpe));
const recent = (rpe: number) => ["2026-12-02", "2026-12-04", "2026-12-07"].map((d) => run(d, rpe));

describe("easyRunEffort", () => {
  it("says harder when the recent easy runs are rated at least 1 point higher", () => {
    const r = easyRunEffort([...baseline(3), ...recent(5)], TODAY);
    expect(r).toMatchObject({ kind: "harder", recentAvg: 5, baselineAvg: 3, diff: 2, recentRuns: 3, baselineRuns: 5 });
  });

  it("is symmetric: easier when rated lower", () => {
    expect(easyRunEffort([...baseline(5), ...recent(3)], TODAY)).toMatchObject({ kind: "easier", diff: -2 });
  });

  it("says same under the threshold and treats exactly 1 point as a difference", () => {
    expect(easyRunEffort([...baseline(4), ...recent(4)], TODAY)?.kind).toBe("same");
    expect(easyRunEffort([...baseline(3), ...recent(4)], TODAY)?.kind).toBe("harder");
    expect(easyRunEffort([...baseline(4), ...recent(3)], TODAY)?.kind).toBe("easier");
  });

  it("is silent with fewer than 3 rated easy runs or too little baseline", () => {
    expect(easyRunEffort(recent(5).slice(1), TODAY)).toBeNull();
    expect(easyRunEffort([...baseline(3).slice(2), ...recent(5)], TODAY)).toBeNull();
    expect(easyRunEffort([], TODAY)).toBeNull();
  });

  it("ignores unrated, invalid-RPE, non-easy, Strava, very short and future runs", () => {
    const noise = [
      run("2026-12-05", null),
      run("2026-12-05", 11),
      run("2026-12-05", 4.5),
      run("2026-12-05", 9, { easy: false }),
      run("2026-12-05", 9, { source: "strava" }),
      run("2026-12-06", 9, { durationS: 600, distanceKm: 1.5 }),
      run("2026-12-20", 9),
    ];
    expect(easyRunEffort([...baseline(3), ...recent(3), ...noise], TODAY)).toMatchObject({ kind: "same", recentRuns: 3, baselineRuns: 5 });
  });

  it("compares only runs at a similar pace", () => {
    // baseline runs at 8:00/km are far from the recent 6:00/km, so they are not comparable
    const slow = baseline(2).map((r) => ({ ...r, durationS: 2880 }));
    expect(easyRunEffort([...slow, ...recent(5)], TODAY)).toBeNull();
    // within 10%: 6:30/km vs 6:00/km counts
    const near = baseline(3).map((r) => ({ ...r, durationS: 2340 }));
    expect(easyRunEffort([...near, ...recent(5)], TODAY)?.kind).toBe("harder");
  });

  it("uses only the 6 weeks before the recent runs", () => {
    const old = ["2026-09-01", "2026-09-08", "2026-09-15", "2026-09-22"].map((d) => run(d, 2));
    expect(easyRunEffort([...old, ...recent(5)], TODAY)).toBeNull();
  });

  it("does not depend on input order", () => {
    const all = [...baseline(3), ...recent(5)];
    expect(easyRunEffort([...all].reverse(), TODAY)).toEqual(easyRunEffort(all, TODAY));
  });
});
