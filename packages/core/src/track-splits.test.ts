import { describe, expect, it } from "vitest";
import { REP_TIME_DISTANCES_M, REP_TIME_PACE_RANGE_SEC, repTimeTable, repTimeTsv, trackSplits } from "./track-splits";

describe("trackSplits", () => {
  it("scales pace to each track distance", () => {
    const rows = trackSplits(240)!;
    expect(rows.map((r) => r.distanceM)).toEqual([200, 400, 600, 800, 1000, 1200, 1600]);
    expect(rows.find((r) => r.distanceM === 400)!.seconds).toBeCloseTo(96, 9);
    expect(rows.find((r) => r.distanceM === 1000)!.seconds).toBe(240);
    expect(rows.find((r) => r.distanceM === 1600)!.seconds).toBeCloseTo(384, 9);
  });
  it("accepts the boundaries", () => {
    expect(trackSplits(90)).not.toBeNull();
    expect(trackSplits(900)).not.toBeNull();
  });
  it("rejects out-of-range and non-finite pace", () => {
    expect(trackSplits(89)).toBeNull();
    expect(trackSplits(901)).toBeNull();
    expect(trackSplits(NaN)).toBeNull();
    expect(trackSplits(Infinity)).toBeNull();
  });
});

describe("repTimeTable", () => {
  const rows = repTimeTable();
  const at = (pace: string) => rows.find((r) => r.pace === pace)!;

  it("covers 3:00-7:30 every 15 s", () => {
    const { min, max, step } = REP_TIME_PACE_RANGE_SEC;
    expect(rows).toHaveLength((max - min) / step + 1);
    expect(rows[0]?.pace).toBe("3:00");
    expect(rows.at(-1)?.pace).toBe("7:30");
  });

  it("has 200/400/800/1000/1200 m columns", () => {
    expect(REP_TIME_DISTANCES_M).toEqual([200, 400, 800, 1000, 1200]);
    for (const r of rows) expect(r.times).toHaveLength(5);
  });

  it("4:30/km gives 400 m in 1:48 and 1000 m in 4:30", () => {
    expect(at("4:30").times).toEqual(["0:54", "1:48", "3:36", "4:30", "5:24"]);
  });

  it("never shows a 60 in the seconds part (boundary: 3:15/km, 7:30/km)", () => {
    expect(at("3:15").times).toEqual(["0:39", "1:18", "2:36", "3:15", "3:54"]);
    expect(at("7:30").times).toEqual(["1:30", "3:00", "6:00", "7:30", "9:00"]);
    for (const r of rows) for (const t of r.times) expect(t).toMatch(/^\d+:[0-5]\d$/);
  });

  it("TSV matches the rows", () => {
    const lines = repTimeTsv(["a", "b", "c", "d", "e", "f"]).split("\n");
    expect(lines).toHaveLength(rows.length + 1);
    expect(lines[0]).toBe("a\tb\tc\td\te\tf");
    expect(lines[1]).toBe("3:00\t0:36\t1:12\t2:24\t3:00\t3:36");
  });
});
