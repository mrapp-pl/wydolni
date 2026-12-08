import { describe, expect, it } from "vitest";
import { elevationBars, paceRhythmBars, ROUTE_PROFILES, routePoints, routeSegments } from "./motifs";

describe("route motif geometry", () => {
  it("is deterministic and cycles through the fixed profiles", () => {
    expect(routePoints(1)).toEqual(routePoints(1));
    expect(routePoints(0)).not.toEqual(routePoints(1));
    expect(routePoints(ROUTE_PROFILES.length)).toEqual(routePoints(0));
    expect(routePoints(-1)).toEqual(routePoints(1));
  });
  it("keeps every point inside the box and spans the full width", () => {
    const pts = routePoints(2, 300, 20);
    expect(pts[0]!.x).toBe(0);
    expect(pts[pts.length - 1]!.x).toBeCloseTo(300);
    for (const p of pts) {
      expect(p.y).toBeGreaterThanOrEqual(1);
      expect(p.y).toBeLessThanOrEqual(19);
    }
  });
  it("turns the points into n-1 segments whose lengths add up to the polyline length", () => {
    const pts = routePoints(0, 240, 16);
    const segs = routeSegments(pts);
    expect(segs).toHaveLength(pts.length - 1);
    const polyline = pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y), 0);
    expect(segs.reduce((s, x) => s + x.length, 0)).toBeCloseTo(polyline);
  });
  it("gives a flat segment angle 0 and a falling one a positive angle (y grows downwards)", () => {
    const [flat, down] = routeSegments([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 10 }]);
    expect(flat!.angleDeg).toBeCloseTo(0);
    expect(down!.angleDeg).toBeCloseTo(45);
  });
});

describe("pace rhythm bars", () => {
  it("makes the fastest split the tallest and clamps slow or invalid ones", () => {
    const bars = paceRhythmBars([300, 310, 400, 0, Number.NaN], 32);
    expect(bars[0]).toBe(32);
    expect(bars[1]!).toBeLessThan(32);
    expect(bars[2]!).toBeLessThan(bars[1]!);
    expect(bars[3]).toBeCloseTo(32 * 0.35);
    expect(bars[4]).toBeCloseTo(32 * 0.35);
  });
  it("handles empty and all-invalid input", () => {
    expect(paceRhythmBars([], 32)).toEqual([]);
    expect(paceRhythmBars([0, 0], 32)).toEqual([11.2, 11.2]);
  });
});

describe("elevation bars geometry", () => {
  it("returns nothing for fewer than two usable samples", () => {
    expect(elevationBars([])).toEqual([]);
    expect(elevationBars([100])).toEqual([]);
    expect(elevationBars([100, Number.NaN])).toEqual([]);
  });
  it("scales the lowest point to the minimum share and the highest to the full height", () => {
    const bars = elevationBars([100, 120, 140, 160], 4, 40, 0.25);
    expect(bars).toEqual([10, 20, 30, 40]);
  });
  it("draws a flat route at mid-height", () => {
    expect(elevationBars([50, 50, 50], 3, 40)).toEqual([20, 20, 20]);
  });
  it("averages many samples into at most `columns` bars", () => {
    const samples = Array.from({ length: 500 }, (_, i) => i);
    const bars = elevationBars(samples, 40, 40);
    expect(bars).toHaveLength(40);
    expect(bars[0]).toBeLessThan(bars[39]!);
    expect(Math.max(...bars)).toBe(40);
  });
  it("never has more columns than samples", () => {
    expect(elevationBars([1, 2, 3], 40)).toHaveLength(3);
  });
});
