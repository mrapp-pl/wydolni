import { describe, expect, it } from "vitest";
import { duplicatePairKey, findLikelyDuplicates, idsExcludedByChoices } from "./activity-duplicates";

const run = (id: string, startedAt: string, distanceM: number | null) => ({ id, startedAt, distanceM });

describe("findLikelyDuplicates", () => {
  it("flags the same run from two sources", () => {
    const pairs = findLikelyDuplicates([run("w", "2026-12-01T06:00:00Z", 10000), run("h", "2026-12-01T06:02:00Z", 10150)]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0]!.a.id).toBe("w");
    expect(pairs[0]!.b.id).toBe("h");
  });

  it("does not flag a morning and an evening run", () => {
    expect(findLikelyDuplicates([run("m", "2026-12-01T06:00:00Z", 10000), run("e", "2026-12-01T17:00:00Z", 10000)])).toEqual([]);
  });

  it("thresholds: 5 min start gap and 3 % distance are exclusive limits", () => {
    expect(findLikelyDuplicates([run("a", "2026-12-01T06:00:00Z", 10000), run("b", "2026-12-01T06:05:00Z", 10000)])).toHaveLength(1);
    expect(findLikelyDuplicates([run("a", "2026-12-01T06:00:00Z", 10000), run("b", "2026-12-01T06:05:01Z", 10000)])).toEqual([]);
    expect(findLikelyDuplicates([run("a", "2026-12-01T06:00:00Z", 10000), run("b", "2026-12-01T06:01:00Z", 10250)])).toHaveLength(1);
    expect(findLikelyDuplicates([run("a", "2026-12-01T06:00:00Z", 10000), run("b", "2026-12-01T06:01:00Z", 10310)])).toEqual([]);
  });

  it("ignores missing, zero and invalid input", () => {
    expect(findLikelyDuplicates([run("a", "2026-12-01T06:00:00Z", null), run("b", "2026-12-01T06:00:00Z", null)])).toEqual([]);
    expect(findLikelyDuplicates([run("a", "2026-12-01T06:00:00Z", 0), run("b", "2026-12-01T06:00:00Z", 0)])).toEqual([]);
    expect(findLikelyDuplicates([run("a", "nope", 5000), run("b", "2026-12-01T06:00:00Z", 5000)])).toEqual([]);
  });

  it("does not pair across the Europe/Warsaw midnight", () => {
    // 22:58 UTC = 23:58 in Warsaw (winter), 23:01 UTC = 00:01 next day
    expect(findLikelyDuplicates([run("a", "2026-12-01T22:58:00Z", 8000), run("b", "2026-12-01T23:01:00Z", 8000)])).toEqual([]);
  });

  it("uses each activity once, pairing the closest starts", () => {
    const pairs = findLikelyDuplicates([
      run("a", "2026-12-01T06:00:00Z", 10000),
      run("b", "2026-12-01T06:01:00Z", 10000),
      run("c", "2026-12-01T06:03:00Z", 10000),
    ]);
    expect(pairs).toHaveLength(1);
    expect([pairs[0]!.a.id, pairs[0]!.b.id]).toEqual(["a", "b"]);
  });
});

describe("idsExcludedByChoices", () => {
  const pairs = findLikelyDuplicates([run("w", "2026-12-01T06:00:00Z", 10000), run("h", "2026-12-01T06:01:00Z", 10000)]);
  const key = duplicatePairKey(pairs[0]!);

  it("keeps both by default", () => {
    expect(idsExcludedByChoices(pairs, {}).size).toBe(0);
    expect(idsExcludedByChoices(pairs, { [key]: "keep-both" }).size).toBe(0);
  });

  it("drops only the other one on an explicit choice", () => {
    expect([...idsExcludedByChoices(pairs, { [key]: "keep-a" })]).toEqual(["h"]);
    expect([...idsExcludedByChoices(pairs, { [key]: "keep-b" })]).toEqual(["w"]);
  });
});
