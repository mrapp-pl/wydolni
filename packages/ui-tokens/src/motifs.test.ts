import { describe, expect, it } from "vitest";
import { paceRhythmBars, ROUTE_PROFILES, routePoints, routeSegments } from "./motifs";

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
