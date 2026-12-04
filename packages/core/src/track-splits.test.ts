import { describe, expect, it } from "vitest";
import { REP_TIME_DISTANCES_M, REP_TIME_PACE_RANGE_SEC, repTimeTable, repTimeTsv, trackLapsLabel, trackSplits, TRACK_TIME_PAGE_DISTANCES_M, trackTimeDistanceFromSlug, trackTimeLabel, trackTimeSlug, trackTimeTable, trackTimeTsv } from "./track-splits";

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

describe("trackLapsLabel", () => {
  it("counts laps of a 400 m track as Polish decimals without trailing zeros", () => {
    expect(trackLapsLabel(1500)).toBe("3,75");
    expect(trackLapsLabel(3000)).toBe("7,5");
    expect(trackLapsLabel(1600)).toBe("4");
    expect(trackLapsLabel(1000, 200)).toBe("5");
    expect(trackLapsLabel(0)).toBe("–");
  });
});

describe("single-distance track pages", () => {
  it("has a closed slug list; unknown slugs are rejected", () => {
    expect(TRACK_TIME_PAGE_DISTANCES_M.map(trackTimeSlug)).toEqual([
      "czasy-na-200-m", "czasy-na-600-m", "czasy-na-800-m", "czasy-na-1000-m", "czasy-na-1500-m", "czasy-na-1600-m", "czasy-na-2000-m", "czasy-na-3000-m", "czasy-na-3200-m", "czasy-na-5000-m", "czasy-na-10000-m",
    ]);
    expect(trackTimeDistanceFromSlug("czasy-na-5000-m")).toBe(5000);
    expect(trackTimeDistanceFromSlug("czasy-na-1600-m")).toBe(1600);
    expect(trackTimeDistanceFromSlug("czasy-na-400-m")).toBeUndefined();
    expect(trackTimeDistanceFromSlug("czasy-na-300-m")).toBeUndefined();
  });

  it("computes golden values", () => {
    expect(trackTimeLabel(270, 800)).toBe("3:36");
    expect(trackTimeLabel(300, 1600)).toBe("8:00");
    expect(trackTimeLabel(240, 1000)).toBe("4:00");
    expect(trackTimeLabel(270, 200)).toBe("0:54");
  });

  it("rolls 59.6 s over to 1:00, never 0:60", () => {
    expect(trackTimeLabel(298, 200)).toBe("1:00");
    expect(trackTimeLabel(299.5, 200)).toBe("1:00");
    expect(trackTimeLabel(295, 200)).toBe("0:59");
  });

  it("table covers 3:00-7:30 in 15 s steps and never prints x:60", () => {
    for (const m of TRACK_TIME_PAGE_DISTANCES_M) {
      const rows = trackTimeTable(m);
      expect(rows[0]!.pace).toBe("3:00");
      expect(rows[rows.length - 1]!.pace).toBe("7:30");
      expect(rows).toHaveLength(19);
      for (const r of rows) expect(`${r.pace} ${r.time}`).not.toMatch(/:60/);
    }
  });

  it("TSV has a header and one line per row", () => {
    const lines = trackTimeTsv(800, ["Tempo", "Czas"]).split("\n");
    expect(lines[0]).toBe("Tempo\tCzas");
    expect(lines).toHaveLength(20);
    expect(lines).toContain("4:30\t3:36");
  });
});
