import { describe, expect, it } from "vitest";
import { DISTANCE_IN_TIME_MINUTES, distanceInTimeRows, distanceInTimeSlug, TRACK_SPLIT_DISTANCES_M, trackSplitsTable, INTERVAL_DISTANCES_M, PACE_TABLE_DISTANCES, intervalTimes, paceTableBySlug, paceTableRows } from "./pace-table";
import { formatDuration } from "./time";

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
        expect(r.pace).toMatch(/^\d:[0-5]\d$/);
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
    expect(TRACK_SPLIT_DISTANCES_M).toEqual([200, 400, 800, 1000, 1600]);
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
    for (const m of [20, 40, 50, 90]) expect(list).toContain(m);
    expect(distanceInTimeRows(90).find((r) => r.pace === "6:00")!.distanceKm).toBe(15);
    expect(distanceInTimeRows(20).find((r) => r.pace === "5:00")!.distanceKm).toBe(4);
  });

  it("adres: ile-km-w-30-minut", () => {
    expect(distanceInTimeSlug(30)).toBe("ile-km-w-30-minut");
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
