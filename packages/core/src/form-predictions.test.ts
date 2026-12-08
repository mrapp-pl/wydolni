import { describe, expect, it } from "vitest";
import { formPredictions } from "./form-predictions";
import type { RecordActivity } from "./records";

const run = (id: string, date: string, km: number, s: number, extra: Partial<RecordActivity> = {}): RecordActivity => ({
  id, local_date: date, started_at: `${date}T08:00:00Z`, sport: "run", distance_m: km * 1000, duration_s: s, ...extra,
});
const TODAY = "2026-12-08";

describe("formPredictions", () => {
  it("returns nothing without efforts", () => {
    expect(formPredictions([], TODAY)).toEqual([]);
  });
  it("one recent 10 k gives ranges for 5k..marathon with the base shown", () => {
    const r = formPredictions([run("a", "2026-12-01", 10, 3000)], TODAY);
    expect(r.map((p) => p.target)).toEqual(["5k", "10k", "hm", "marathon"]);
    const tenK = r.find((p) => p.target === "10k")!;
    expect(tenK.range.fast).toBeLessThanOrEqual(tenK.range.slow);
    expect(Math.abs(tenK.range.fast - 3000)).toBeLessThan(60);
    expect(tenK.base).toMatchObject({ activityId: "a", date: "2026-12-01" });
    expect(tenK.confidence).toBe("high");
  });
  it("ignores stale efforts (> 8 weeks) and runs shorter than 3 km", () => {
    expect(formPredictions([run("old", "2026-09-01", 10, 3000), run("short", "2026-12-05", 2, 600)], TODAY)).toEqual([]);
  });
  it("hides a marathon predicted from a 5 k and lowers confidence for the half", () => {
    const r = formPredictions([run("a", "2026-12-03", 5, 1500)], TODAY);
    expect(r.find((p) => p.target === "marathon")).toBeUndefined();
    expect(r.find((p) => p.target === "hm")!.confidence).not.toBe("high");
  });
  it("old base lowers confidence", () => {
    const r = formPredictions([run("a", "2026-10-25", 10, 3000)], TODAY);
    expect(r.find((p) => p.target === "10k")!.confidence).toBe("low");
  });
  it("skips Strava-sourced and non-run activities and future dates", () => {
    const rows = [run("s", "2026-12-01", 10, 2500, { source: "strava" }), run("b", "2026-12-01", 10, 2500, { sport: "ride" }), run("f", "2026-12-20", 10, 2500)];
    expect(formPredictions(rows, TODAY)).toEqual([]);
  });
  it("picks the base that predicts fastest", () => {
    const r = formPredictions([run("slow", "2026-12-01", 10, 3300), run("fast", "2026-12-02", 10, 3000)], TODAY);
    expect(r.find((p) => p.target === "10k")!.base.activityId).toBe("fast");
  });
});
