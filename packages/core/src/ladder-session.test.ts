import { describe, expect, it } from "vitest";
import { ladderSession, parseSegmentList } from "./ladder-session";

describe("parseSegmentList", () => {
  it("accepts space, comma, semicolon and plus separators", () => {
    const want = [400, 800, 1200, 800, 400];
    expect(parseSegmentList("400 800 1200 800 400")).toEqual(want);
    expect(parseSegmentList("400,800,1200,800,400")).toEqual(want);
    expect(parseSegmentList(" 400 + 800; 1200 , 800 +400 ")).toEqual(want);
  });

  it("rejects empty, single, non-integer, non-numeric and out-of-range values", () => {
    expect(parseSegmentList("")).toBeNull();
    expect(parseSegmentList("400")).toBeNull();
    expect(parseSegmentList("400 800,5")).toBeNull();
    expect(parseSegmentList("400 49")).toBeNull();
    expect(parseSegmentList("400 5001")).toBeNull();
    expect(parseSegmentList("400 abc")).toBeNull();
    expect(parseSegmentList("400 -800")).toBeNull();
    expect(parseSegmentList("400 800.5")).toBeNull();
    expect(parseSegmentList("400 1e3")).toBeNull();
    expect(parseSegmentList("400 000800")).toBeNull();
  });

  it("limits the number of segments to 30", () => {
    expect(parseSegmentList(Array(30).fill("200").join(" "))).toHaveLength(30);
    expect(parseSegmentList(Array(31).fill("200").join(" "))).toBeNull();
  });
});

describe("ladderSession", () => {
  it("400-800-1200-800-400 m at 4:00/km with 90 s rest", () => {
    const r = ladderSession({ segmentsM: [400, 800, 1200, 800, 400], paceSPerKm: 240, restSeconds: 90 })!;
    expect(r.workKm).toBeCloseTo(3.6, 9);
    expect(r.segments.map((s) => s.seconds)).toEqual([96, 192, 288, 192, 96].map((x) => expect.closeTo(x, 9)));
    expect(r.workSeconds).toBeCloseTo(864, 9);
    expect(r.restSeconds).toBe(360); // 4 przerwy, nie 5
    expect(r.totalSeconds).toBeCloseTo(1224, 9);
  });

  it("two equal segments match the equal-repeat case and zero rest adds nothing", () => {
    const r = ladderSession({ segmentsM: [1000, 1000], paceSPerKm: 300, restSeconds: 0 })!;
    expect(r.workSeconds).toBe(600);
    expect(r.totalSeconds).toBe(600);
  });

  it("rejects out-of-range input", () => {
    const ok = { segmentsM: [400, 800], paceSPerKm: 240, restSeconds: 60 };
    expect(ladderSession(ok)).not.toBeNull();
    expect(ladderSession({ ...ok, segmentsM: [400] })).toBeNull();
    expect(ladderSession({ ...ok, segmentsM: [400, 49] })).toBeNull();
    expect(ladderSession({ ...ok, segmentsM: [400, NaN] })).toBeNull();
    expect(ladderSession({ ...ok, paceSPerKm: 119 })).toBeNull();
    expect(ladderSession({ ...ok, paceSPerKm: 1201 })).toBeNull();
    expect(ladderSession({ ...ok, restSeconds: -1 })).toBeNull();
    expect(ladderSession({ ...ok, restSeconds: 1801 })).toBeNull();
  });
});
