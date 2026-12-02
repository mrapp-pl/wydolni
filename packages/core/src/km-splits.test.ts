import { describe, expect, it } from "vitest";
import { analyzeKmSplits, parseKmSplits } from "./km-splits";

describe("analyzeKmSplits", () => {
  it("an even run has no spread and no half difference", () => {
    const r = analyzeKmSplits([300, 300, 300, 300])!;
    expect(r).toMatchObject({ count: 4, averagePaceSPerKm: 300, spreadSPerKm: 0, halfDiffSPerKm: 0, stdDevSPerKm: 0 });
  });

  it("finds fastest and slowest km (first occurrence on ties) and the halves", () => {
    const r = analyzeKmSplits([300, 290, 310, 290, 320, 330])!;
    expect(r.fastest).toEqual({ km: 2, paceSPerKm: 290 });
    expect(r.slowest).toEqual({ km: 6, paceSPerKm: 330 });
    expect(r.spreadSPerKm).toBe(40);
    // first 3: 300, second 3: 290,320,330 -> 313
    expect(r.firstHalfSPerKm).toBe(300);
    expect(r.secondHalfSPerKm).toBe(313);
    expect(r.halfDiffSPerKm).toBe(13);
    expect(r.averagePaceSPerKm).toBe(307);
  });

  it("an odd count leaves the middle split out of the halves", () => {
    const r = analyzeKmSplits([300, 400, 310])!;
    expect(r.firstHalfSPerKm).toBe(300);
    expect(r.secondHalfSPerKm).toBe(310);
  });

  it("standard deviation is the population one, one decimal", () => {
    // 290, 310: mean 300, deviations 10 -> 10
    expect(analyzeKmSplits([290, 310])!.stdDevSPerKm).toBe(10);
  });

  it("rejects bad counts and implausible or non-finite paces", () => {
    expect(analyzeKmSplits([300])).toBeNull();
    expect(analyzeKmSplits(Array.from({ length: 101 }, () => 300))).toBeNull();
    expect(analyzeKmSplits([300, 100])).toBeNull();
    expect(analyzeKmSplits([300, 1300])).toBeNull();
    expect(analyzeKmSplits([300, NaN])).toBeNull();
  });
});

describe("parseKmSplits", () => {
  it("reads lines, spaces and semicolons", () => {
    expect(parseKmSplits("5:10 5:08\n5:12;5:00")).toEqual([310, 308, 312, 300]);
  });

  it("ignores blank lines and surrounding whitespace", () => {
    expect(parseKmSplits("  4:30\r\n\r\n4:40  \n")).toEqual([270, 280]);
  });

  it("is null for a single value, garbage or implausible paces", () => {
    expect(parseKmSplits("5:00")).toBeNull();
    expect(parseKmSplits("5:00 abc")).toBeNull();
    expect(parseKmSplits("5:00 0:30")).toBeNull();
    expect(parseKmSplits("")).toBeNull();
  });
});
