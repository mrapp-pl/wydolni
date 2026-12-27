import { describe, expect, it } from "vitest";
import { resolveHrLoadInputs } from "./hr-load";
import { loadBasis } from "./load-basis";

const series = (hr: number, rpe: number, guess: number, hrUnused = 0, ratingScale: number | null = null) => ({ sources: { hr, rpe, guess }, hrUnused, ratingScale });

describe("loadBasis", () => {
  it("lists used sources and the assumed values", () => {
    expect(loadBasis(series(3, 0, 2), resolveHrLoadInputs({ hrMax: 190 }))).toEqual({
      counts: [{ source: "hr", count: 3 }, { source: "guess", count: 2 }],
      assumed: [{ key: "hrThreshold", bpm: 168 }, { key: "hrRest", bpm: 60 }],
      problem: null,
      waiting: 0,
      ratings: null,
    });
    expect(loadBasis(series(0, 1, 0), resolveHrLoadInputs({ hrMax: 190 })).assumed).toEqual([]);
  });

  it("tells how ratings relate to heart rate", () => {
    const ready = resolveHrLoadInputs({ hrMax: 190 });
    expect(loadBasis(series(5, 2, 0, 0, 1.94), ready).ratings).toEqual({ kind: "converted", factor: 1.9 });
    expect(loadBasis(series(5, 2, 0, 0, 1.04), ready).ratings).toBeNull();
    expect(loadBasis(series(5, 0, 0, 0, 1.94), ready).ratings).toBeNull();
    expect(loadBasis(series(5, 2, 0), ready).ratings).toEqual({ kind: "unknown" });
    expect(loadBasis(series(0, 2, 0), ready).ratings).toBeNull();
  });

  it("says why recorded heart rate is not used, only when there is some", () => {
    expect(loadBasis(series(0, 0, 4, 4), { kind: "missing" })).toMatchObject({ problem: "missing", waiting: 4 });
    expect(loadBasis(series(0, 0, 4, 4), { kind: "implausible" }).problem).toBe("implausible");
    expect(loadBasis(series(0, 0, 4, 4), null).problem).toBe("unavailable");
    expect(loadBasis(series(0, 0, 4), { kind: "missing" }).problem).toBeNull();
  });
});
