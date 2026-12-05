import { describe, expect, it } from "vitest";
import { KM_PER_MILE } from "./calculators";
import { formatDuration } from "./time";
import { nearestPaceIndex, walkingPaceTable, MILE_PACE_TABLE_RANGE_SEC, milePaceRows, milePaceReverseRows, MILE_PACE_REVERSE_RANGE_SEC, DISTANCE_IN_TIME_MINUTES, distanceInTimeRows, distanceInTimeSlug, TRACK_PACE_TABLE_DISTANCES_M, trackSplitsTable, INTERVAL_DISTANCES_M, PACE_TABLE_DISTANCES, ULTRA_SPLIT_PACES_SEC, ultraSplitRows, intervalTimes, paceTableBySlug, paceTableRows , tableToTsv, paceTableTsv, distanceInTimeTsv, milePaceTsv, PACE_PAGES, pacePageSlug, pacePageBySlug, pacePageData, raceTargetsNearPace, adjacentPacePages } from "./pace-table";

describe("pace table", () => {
  it("ma unikalne adresy i znajduje dystans po adresie", () => {
    expect(new Set(PACE_TABLE_DISTANCES.map((d) => d.slug)).size).toBe(PACE_TABLE_DISTANCES.length);
    expect(paceTableBySlug("maraton")?.distanceKm).toBe(42.195);
    expect(paceTableBySlug("nie-ma")).toBeUndefined();
  });

  it("10 km: tempo 5:00 → 50:00, 12,0 km/h", () => {
    const rows = paceTableRows(paceTableBySlug("10-km")!);
    const row = rows.find((r) => r.pace === "5:00")!;
    expect(row.time).toBe("50:00");
    expect(row.speedKmh).toBe(12);
  });

  it("półmaraton: tempo 5:40 → 1:59:33", () => {
    const rows = paceTableRows(paceTableBySlug("polmaraton")!);
    const row = rows.find((r) => r.paceSecPerKm === 340)!;
    expect(row.time).toBe("1:59:33");
  });

  it("15, 20 i 30 km: tempo 5:00 → 1:15:00, 1:40:00, 2:30:00", () => {
    const at = (slug: string) => paceTableRows(paceTableBySlug(slug)!).find((r) => r.pace === "5:00")!.time;
    expect(at("15-km")).toBe("1:15:00");
    expect(at("20-km")).toBe("1:40:00");
    expect(at("30-km")).toBe("2:30:00");
  });

  it("maraton: tempo 5:00 → 3:30:59", () => {
    const row = paceTableRows(paceTableBySlug("maraton")!).find((r) => r.pace === "5:00")!;
    expect(row.time).toBe("3:30:59");
  });

  it("wiersze rosnące, bez „:60” i bez pustych wartości", () => {
    for (const def of PACE_TABLE_DISTANCES) {
      const rows = paceTableRows(def);
      expect(rows.length).toBeGreaterThan(10);
      rows.forEach((r, i) => {
        expect(r.pace).toMatch(/^\d+:[0-5]\d$/);
        expect(r.time).not.toContain("--");
        expect(r.time).not.toMatch(/:60/);
        if (i > 0) expect(r.timeSeconds).toBeGreaterThan(rows[i - 1]!.timeSeconds);
      });
    }
  });
});

describe("intervalTimes", () => {
  it("tempo 4:00/km: 400 m = 1:36, 1000 m = 4:00", () => {
    const rows = intervalTimes(240);
    expect(rows.find((r) => r.distanceM === 400)!.seconds).toBe(96);
    expect(rows.find((r) => r.distanceM === 1000)!.seconds).toBe(240);
    expect(rows.map((r) => r.distanceM)).toEqual([...INTERVAL_DISTANCES_M]);
  });

  it("czasy rosną z dystansem, a zaokrąglenie nigdy nie daje „:60”", () => {
    for (let pace = 150; pace <= 600; pace += 7) {
      const rows = intervalTimes(pace);
      rows.forEach((r, i) => {
        if (i > 0) expect(r.seconds).toBeGreaterThan(rows[i - 1]!.seconds);
        expect(formatDuration(r.seconds)).not.toMatch(/:60$/);
      });
    }
  });

  it("złe tempo → pusta lista", () => {
    for (const p of [0, -3, Number.NaN, Number.POSITIVE_INFINITY, 1801]) expect(intervalTimes(p)).toEqual([]);
  });
});

describe("trackSplitsTable", () => {
  const rows = trackSplitsTable();
  it("tempa od 3:30 do 6:30 co 15 s (13 wierszy)", () => {
    expect(rows).toHaveLength(13);
    expect(rows[0]!.paceSecPerKm).toBe(210);
    expect(rows[12]!.paceSecPerKm).toBe(390);
    expect(rows.map((r) => r.paceSecPerKm % 15)).toEqual(Array(13).fill(0));
  });
  it("czasy dla 4:00/km: 200 m = 0:48, 400 m = 1:36, 1600 m = 6:24", () => {
    const row = rows.find((r) => r.paceSecPerKm === 240)!;
    expect(TRACK_PACE_TABLE_DISTANCES_M).toEqual([200, 400, 800, 1000, 1600]);
    expect(row.splitSeconds).toEqual([48, 96, 192, 240, 384]);
  });
  it("zaokrągla do pełnej sekundy (3:45/km → 200 m = 45 s, 3:30/km → 200 m = 42 s)", () => {
    expect(rows[0]!.splitSeconds[0]).toBe(42);
    expect(rows[1]!.splitSeconds).toEqual([45, 90, 180, 225, 360]);
    expect(rows.find((r) => r.paceSecPerKm === 225)!.splitSeconds[0]).toBe(45);
  });
  it("wszystkie czasy to liczby całkowite", () => {
    for (const r of rows) for (const s of r.splitSeconds) expect(Number.isInteger(s)).toBe(true);
  });

  it("3 km, 1500 m i mila: czas = tempo × dystans, bez „x:60”, monotonicznie", () => {
    const at = (slug: string, pace: number) => paceTableRows(paceTableBySlug(slug)!).find((r) => r.paceSecPerKm === pace)!;
    expect(at("3-km", 300).time).toBe("15:00");
    expect(at("1500-m", 300).time).toBe("7:30");
    expect(at("mila", 360).time).toBe("9:39");
    for (const slug of ["3-km", "1500-m", "mila"]) {
      const rows = paceTableRows(paceTableBySlug(slug)!);
      expect(rows.length).toBeGreaterThan(50);
      for (let i = 1; i < rows.length; i++) expect(rows[i]!.timeSeconds).toBeGreaterThan(rows[i - 1]!.timeSeconds);
      for (const r of rows) expect(r.time).not.toMatch(/:60/);
    }
  });
});

describe("distanceInTimeRows", () => {
  it("60 min w tempie 6:00 = 10 km; 30 min w 6:00 = 5 km; 45 min w 6:00 = 7,5 km", () => {
    const at = (m: number) => distanceInTimeRows(m).find((r) => r.pace === "6:00")!.distanceKm;
    expect(at(60)).toBe(10);
    expect(at(30)).toBe(5);
    expect(at(45)).toBe(7.5);
  });

  it("tempo 4:00–8:00 co 15 s (17 wierszy), dystans maleje wraz z wolniejszym tempem", () => {
    for (const m of DISTANCE_IN_TIME_MINUTES) {
      const rows = distanceInTimeRows(m);
      expect(rows).toHaveLength(17);
      expect(rows[0]!.pace).toBe("4:00");
      expect(rows.at(-1)!.pace).toBe("8:00");
      for (let i = 1; i < rows.length; i++) expect(rows[i]!.distanceKm).toBeLessThan(rows[i - 1]!.distanceKm);
    }
  });

  it("zły czas (0, ujemny, NaN, Infinity) → pusta lista, bez NaN", () => {
    for (const bad of [0, -5, Number.NaN, Infinity]) expect(distanceInTimeRows(bad)).toEqual([]);
    for (const r of distanceInTimeRows(60)) expect(Number.isFinite(r.distanceKm)).toBe(true);
  });

  it("czasy są unikalne, rosnące i mają dodatkowe strony 20/40/50/90", () => {
    const list = [...DISTANCE_IN_TIME_MINUTES];
    expect(new Set(list).size).toBe(list.length);
    expect(list).toEqual([...list].sort((a, b) => a - b));
    for (const m of [10, 12, 15, 20, 25, 35, 40, 50, 75, 90, 100, 120, 150, 180]) expect(list).toContain(m);
    expect(distanceInTimeRows(150).find((r) => r.pace === "6:00")!.distanceKm).toBe(25);
    expect(distanceInTimeRows(75).find((r) => r.pace === "6:00")!.distanceKm).toBe(12.5);
    expect(distanceInTimeRows(90).find((r) => r.pace === "6:00")!.distanceKm).toBe(15);
    expect(distanceInTimeRows(20).find((r) => r.pace === "5:00")!.distanceKm).toBe(4);
  });

  it("adres: ile-km-w-30-minut", () => {
    expect(distanceInTimeSlug(30)).toBe("ile-km-w-30-minut");
  });
});

describe("nearestPaceIndex", () => {
  const paces = [300, 305, 310, 315, 320];

  it("trafia w dokładne tempo i w najbliższe", () => {
    expect(nearestPaceIndex(paces, 310)).toBe(2);
    expect(nearestPaceIndex(paces, 307)).toBe(1);
    expect(nearestPaceIndex(paces, 308)).toBe(2);
  });

  it("remis → szybsze tempo (niższy indeks)", () => {
    expect(nearestPaceIndex(paces, 307.5)).toBe(1);
  });

  it("poza tabelą dalej niż pół kroku → null, w granicach pół kroku → skraj", () => {
    expect(nearestPaceIndex(paces, 290)).toBeNull();
    expect(nearestPaceIndex(paces, 400)).toBeNull();
    expect(nearestPaceIndex(paces, 298)).toBe(0);
    expect(nearestPaceIndex(paces, 322)).toBe(4);
  });

  it("odrzuca puste dane i wartości nieskończone", () => {
    expect(nearestPaceIndex([], 300)).toBeNull();
    expect(nearestPaceIndex(paces, Infinity)).toBeNull();
    expect(nearestPaceIndex(paces, 0)).toBeNull();
    expect(nearestPaceIndex(paces, Number.NaN)).toBeNull();
  });
});

describe("walkingPaceTable", () => {
  it("10:00 min/km = 6 km/h and 12:00 = 5 km/h; ranges 8:00-20:00", () => {
    const rows = walkingPaceTable();
    expect(rows[0]!.pace).toBe("8:00");
    expect(rows[rows.length - 1]!.pace).toBe("20:00");
    expect(rows.find((r) => r.pace === "10:00")!.speedKmh).toBe(6);
    expect(rows.find((r) => r.pace === "12:00")!.speedKmh).toBe(5);
  });
  it("times: 12:00 min/km gives 1:00:00 on 5 km and 1:24:00 for 10 000 steps of 0.7 m", () => {
    const r = walkingPaceTable().find((x) => x.pace === "12:00")!;
    expect(r.time5k).toBe("1:00:00");
    expect(r.time10k).toBe("2:00:00");
    expect(r.time10kSteps).toBe("1:24:00");
  });
  it("rejects an invalid stride", () => {
    expect(walkingPaceTable(0)).toEqual([]);
    expect(walkingPaceTable(NaN)).toEqual([]);
    expect(walkingPaceTable(2)).toEqual([]);
  });
});

describe("pace tables: 8 km, 12 km, 25 km, 10 miles", () => {
  const at = (slug: string, paceSec: number) => paceTableRows(paceTableBySlug(slug)!).find((r) => r.paceSecPerKm === paceSec)!;

  it("have the right distances and unique slugs", () => {
    expect(paceTableBySlug("8-km")?.distanceKm).toBe(8);
    expect(paceTableBySlug("12-km")?.distanceKm).toBe(12);
    expect(paceTableBySlug("25-km")?.distanceKm).toBe(25);
    expect(paceTableBySlug("10-mil")?.distanceKm).toBeCloseTo(16.09344, 5);
    expect(new Set(PACE_TABLE_DISTANCES.map((d) => d.slug)).size).toBe(PACE_TABLE_DISTANCES.length);
  });

  it("time = pace x distance, rounded only for display", () => {
    expect(at("8-km", 300).time).toBe("40:00");
    expect(at("12-km", 300).time).toBe("1:00:00");
    expect(at("25-km", 360).time).toBe("2:30:00");
    expect(at("10-mil", 360).time).toBe("1:36:34");
  });

  it("rows are monotonic with no ':60'", () => {
    for (const slug of ["8-km", "12-km", "25-km", "10-mil"]) {
      const rows = paceTableRows(paceTableBySlug(slug)!);
      expect(rows.length).toBeGreaterThan(10);
      rows.forEach((r, i) => {
        expect(r.time).not.toMatch(/:60|--/);
        if (i > 0) expect(r.timeSeconds).toBeGreaterThan(rows[i - 1]!.timeSeconds);
      });
    }
  });
});

describe("pace tables: 11, 13, 17, 18, 40 km", () => {
  const at = (slug: string, paceSec: number) => paceTableRows(paceTableBySlug(slug)!).find((r) => r.paceSecPerKm === paceSec)!;

  it("have the right distances", () => {
    for (const n of [11, 13, 17, 18, 40]) expect(paceTableBySlug(`${n}-km`)?.distanceKm).toBe(n);
  });

  it("last row time matches pace x distance to the second", () => {
    expect(at("11-km", 480).time).toBe("1:28:00");
    expect(at("13-km", 480).time).toBe("1:44:00");
    expect(at("17-km", 480).time).toBe("2:16:00");
    expect(at("18-km", 300).time).toBe("1:30:00");
    expect(at("40-km", 480).time).toBe("5:20:00");
  });

  it("rows are monotonic with no ':60'", () => {
    for (const n of [11, 13, 17, 18, 40]) {
      const rows = paceTableRows(paceTableBySlug(`${n}-km`)!);
      expect(rows.length).toBeGreaterThan(10);
      rows.forEach((r, i) => {
        expect(r.time).not.toMatch(/:60|--/);
        if (i > 0) expect(r.timeSeconds).toBeGreaterThan(rows[i - 1]!.timeSeconds);
      });
    }
  });
});

describe("milePaceRows (min/km → min/milę)", () => {
  const rows = milePaceRows();
  const at = (pace: string) => rows.find((r) => r.pacePerKm === pace)!;

  it("pokrywa 3:00–9:00 co 15 s", () => {
    const { min, max, step } = MILE_PACE_TABLE_RANGE_SEC;
    expect(rows).toHaveLength((max - min) / step + 1);
    expect(rows[0]?.pacePerKm).toBe("3:00");
    expect(rows.at(-1)?.pacePerKm).toBe("9:00");
  });

  it("przykładowe wiersze: 4:00 → 6:26, 5:00 → 8:03, 6:00 → 9:39", () => {
    expect(at("4:00").pacePerMile).toBe("6:26");
    expect(at("5:00").pacePerMile).toBe("8:03");
    expect(at("6:00").pacePerMile).toBe("9:39");
  });

  it("prędkości: 5:00/km → 12,0 km/h i 7,5 mph", () => {
    expect(at("5:00").speedKmh).toBe(12);
    expect(at("5:00").speedMph).toBe(7.5);
  });

  it("nigdy „:60” ani puste wartości", () => {
    for (const r of rows) {
      expect(r.pacePerMile).toMatch(/^\d+:[0-5]\d$/);
      expect(r.pacePerKm).toMatch(/^\d+:[0-5]\d$/);
    }
  });
});

describe("pace tables for 2, 9, 14, 16 and 35 km", () => {
  const time = (slug: string, pace: string) => paceTableRows(paceTableBySlug(slug)!).find((r) => r.pace === pace)?.time;

  it("exist with the right distance", () => {
    expect(["2-km", "9-km", "14-km", "16-km", "35-km"].map((s) => paceTableBySlug(s)?.distanceKm)).toEqual([2, 9, 14, 16, 35]);
  });

  it("compute known finish times", () => {
    expect(time("2-km", "5:00")).toBe("10:00");
    expect(time("9-km", "5:00")).toBe("45:00");
    expect(time("14-km", "6:00")).toBe("1:24:00");
    expect(time("16-km", "5:30")).toBe("1:28:00");
    expect(time("35-km", "6:00")).toBe("3:30:00");
  });

  it("start at a realistic fastest pace and end at 8:00", () => {
    for (const slug of ["2-km", "9-km", "14-km", "16-km", "35-km"]) {
      const rows = paceTableRows(paceTableBySlug(slug)!);
      expect(rows.at(-1)!.pace).toBe("8:00");
      expect(rows[0]!.paceSecPerKm).toBeLessThanOrEqual(255);
    }
  });
});

describe("tab-separated copy of the tables", () => {
  it("tableToTsv joins with tabs and newlines, no trailing newline", () => {
    expect(tableToTsv(["a", "b"], [["1", "2"], ["3", "4"]])).toBe("a\tb\n1\t2\n3\t4");
  });

  it("paceTableTsv: header + one line per row, cells equal the core formatters", () => {
    const def = paceTableBySlug("10-km")!;
    const lines = paceTableTsv(def, ["Tempo", "Czas", "km/h"]).split("\n");
    const rows = paceTableRows(def);
    expect(lines[0]).toBe("Tempo\tCzas\tkm/h");
    expect(lines).toHaveLength(rows.length + 1);
    expect(lines).toContain("5:00\t50:00\t12,0");
    lines.slice(1).forEach((l, i) => expect(l.split("\t")).toEqual([rows[i]!.pace, rows[i]!.time, expect.stringMatching(/^\d+,\d$/)]));
  });

  it("distanceInTimeTsv: 30 minutes at 6:00 is 5 km", () => {
    const lines = distanceInTimeTsv(30, ["Tempo", "Dystans"]).split("\n");
    expect(lines[0]).toBe("Tempo\tDystans");
    expect(lines).toContain("6:00\t5");
    expect(lines).toHaveLength(distanceInTimeRows(30).length + 1);
  });

  it("milePaceTsv: four columns on every line", () => {
    const lines = milePaceTsv(["km", "mi", "km/h", "mph"]).split("\n");
    expect(lines).toHaveLength(milePaceRows().length + 1);
    for (const l of lines) expect(l.split("\t")).toHaveLength(4);
  });
});

describe("ultra tables (50 km, 100 km, 50 mi)", () => {
  const slugs = ["50-km", "100-km", "50-mil"];

  it("resolve with a 5:30-12:00 range and finite rows", () => {
    for (const slug of slugs) {
      const def = paceTableBySlug(slug);
      expect(def, slug).toBeDefined();
      expect(def!.fromPaceSec).toBe(330);
      expect(def!.toPaceSec).toBe(720);
      const rows = paceTableRows(def!);
      expect(rows).toHaveLength((720 - 330) / 5 + 1);
      for (const r of rows) expect(Number.isFinite(r.timeSeconds)).toBe(true);
    }
  });

  it("golden values: 100 km at 6:00/km = 10:00:00; 50 km at 7:00/km = 5:50:00", () => {
    expect(paceTableRows(paceTableBySlug("100-km")!).find((r) => r.pace === "6:00")?.time).toBe("10:00:00");
    expect(paceTableRows(paceTableBySlug("50-km")!).find((r) => r.pace === "7:00")?.time).toBe("5:50:00");
  });

  it("split rows: a checkpoint every 10 km, last row is the finish, no :60", () => {
    const rows = ultraSplitRows(paceTableBySlug("100-km")!);
    expect(rows.map((r) => r.distanceKm)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(rows.at(-1)?.isFinish).toBe(true);
    expect(rows[0]!.times).toHaveLength(ULTRA_SPLIT_PACES_SEC.length);
    expect(rows[0]!.times[0]).toBe("1:00:00"); // 10 km at 6:00
    for (const r of rows) for (const t of r.times) expect(t).not.toMatch(/:60/);
  });

  it("50 mi uses 10 mi checkpoints and ends at the finish; shorter tables have no splits", () => {
    const rows = ultraSplitRows(paceTableBySlug("50-mil")!);
    expect(rows).toHaveLength(5);
    expect(rows[0]!.distanceKm).toBeCloseTo(16.09344, 5);
    expect(rows.at(-1)?.distanceKm).toBeCloseTo(80.4672, 4);
    expect(ultraSplitRows(paceTableBySlug("maraton")!)).toEqual([]);
  });
});

describe("pace pages", () => {
  const at = (pace: number) => pacePageData(pace)!;
  const time = (pace: number, key: string) => at(pace).times.find((x) => x.key === key)!.time;

  it("has 51 unique slugs that round-trip", () => {
    expect(PACE_PAGES).toHaveLength(59);
    expect(new Set(PACE_PAGES.map(pacePageSlug)).size).toBe(PACE_PAGES.length);
    expect([...PACE_PAGES]).toEqual([...PACE_PAGES].sort((a, b) => a - b));
    for (const p of PACE_PAGES) expect(pacePageBySlug(pacePageSlug(p))).toBe(p);
    expect(pacePageSlug(330)).toBe("tempo-5-30");
    expect(pacePageSlug(240)).toBe("tempo-4-00");
    expect(pacePageBySlug("tempo-9-99")).toBeUndefined();
  });

  it("golden values for 5:00, 5:30 and 6:00", () => {
    expect(at(300).speedKmh).toBe(12);
    expect([time(300, "5k"), time(300, "10k"), time(300, "hm"), time(300, "marathon")]).toEqual(["25:00", "50:00", "1:45:29", "3:30:59"]);
    expect(at(330).speedKmh).toBe(10.9);
    expect([time(330, "5k"), time(330, "10k"), time(330, "hm"), time(330, "marathon")]).toEqual(["27:30", "55:00", "1:56:02", "3:52:04"]);
    expect(at(360).speedKmh).toBe(10);
    expect([time(360, "5k"), time(360, "10k"), time(360, "hm"), time(360, "marathon")]).toEqual(["30:00", "1:00:00", "2:06:35", "4:13:10"]);
  });

  it("golden values for the newer 3:40 and 6:35 pages", () => {
    expect(pacePageSlug(220)).toBe("tempo-3-40");
    expect(pacePageSlug(395)).toBe("tempo-6-35");
    expect([time(220, "5k"), time(220, "10k"), time(220, "hm"), time(220, "marathon")]).toEqual(["18:20", "36:40", "1:17:21", "2:34:43"]);
    expect([time(395, "5k"), time(395, "10k"), time(395, "hm"), time(395, "marathon")]).toEqual(["32:55", "1:05:50", "2:18:54", "4:37:47"]);
    for (const pace of [220, 235, 265, 275, 295, 365, 395, 410, 440, 465, 570, 660]) expect(pacePageBySlug(pacePageSlug(pace))).toBe(pace);
  });

  it("never shows :60 and rejects bad paces", () => {
    for (const p of PACE_PAGES) for (const x of at(p).times) expect(x.time).not.toMatch(/:60/);
    expect(pacePageData(0)).toBeNull();
    expect(pacePageData(Number.NaN)).toBeNull();
  });

  it("finds matching /tempo goals", () => {
    const slugs = raceTargetsNearPace(300).map((t) => t.slug);
    expect(slugs).toContain("10-km-50-min");
    expect(raceTargetsNearPace(300, 3, 2).length).toBeLessThanOrEqual(2);
    expect(raceTargetsNearPace(Number.NaN)).toEqual([]);
  });
});

describe("adjacentPacePages", () => {
  it("links to the neighbouring paces and has no neighbour past the ends", () => {
    expect(adjacentPacePages(285)).toEqual({ prev: 280, next: 290 });
    expect(adjacentPacePages(PACE_PAGES[0]!).prev).toBeNull();
    expect(adjacentPacePages(PACE_PAGES[PACE_PAGES.length - 1]!).next).toBeNull();
    expect(adjacentPacePages(123)).toEqual({ prev: null, next: null });
  });
});

describe("milePaceReverseRows (min/mile → min/km)", () => {
  const rows = milePaceReverseRows();

  it("covers 5:00–15:00 per mile in 15 s steps", () => {
    const { min, max, step } = MILE_PACE_REVERSE_RANGE_SEC;
    expect(rows).toHaveLength((max - min) / step + 1);
    expect(rows[0]?.pacePerMile).toBe("5:00");
    expect(rows.at(-1)?.pacePerMile).toBe("15:00");
  });

  it("sample rows: 8:00/mi → 4:58/km, 10:00/mi → 6:13/km", () => {
    expect(rows.find((r) => r.pacePerMile === "8:00")?.pacePerKm).toBe("4:58");
    expect(rows.find((r) => r.pacePerMile === "10:00")?.pacePerKm).toBe("6:13");
  });

  it("round-trips with the forward table within 1 s and never prints x:60", () => {
    for (const r of rows) {
      const [m, s] = r.pacePerKm.split(":").map(Number) as [number, number];
      const back = Math.round((m * 60 + s) * KM_PER_MILE);
      expect(Math.abs(back - r.paceSecPerMile)).toBeLessThanOrEqual(1);
      expect(r.pacePerKm).not.toMatch(/:60$/);
      expect(r.pacePerMile).not.toMatch(/:60$/);
    }
  });

  it("finish times come from the core distances", () => {
    const r = rows.find((x) => x.pacePerMile === "8:00")!;
    expect(r.speedKmh).toBe(12.1);
    expect(r.time5k).toBe("24:51");
    expect(r.time10k).toBe("49:43");
  });
});
