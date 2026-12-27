import { describe, expect, it } from "vitest";
import { athleteZones, zoneSourceOf } from "./athlete";
import { dayHrLimit } from "./plan-week";
import { workoutFromPlanDay } from "./workout";
import {
  checkHrReportLimits,
  hrBands,
  hrReportZones,
  hrZonesFromHrmax,
  hrZonesFromLab,
  hrZonesFromLthr,
  type HrReportLimits,
  karvonenZones,
  readHrReportLimits,
  resolveHrZones,
} from "./zones";

const byCode = <T extends { code: string }>(zones: T[], code: string) => zones.find((z) => z.code === code);

describe("hrZonesFromHrmax", () => {
  it("HRmax 200: E < 150, próg 172–182", () => {
    const zones = hrZonesFromHrmax(200);
    expect(byCode(zones, "E")).toMatchObject({ min: null, max: 150 });
    expect(byCode(zones, "Q")).toMatchObject({ min: 172, max: 182 });
    expect(byCode(zones, "T5K")).toMatchObject({ min: 186, max: 194 });
    expect(zones.every((z) => z.source === "hrmax")).toBe(true);
  });
});

describe("hrZonesFromLthr (Friel)", () => {
  it("LTHR 170", () => {
    const zones = hrZonesFromLthr(170);
    expect(byCode(zones, "E")).toMatchObject({ min: null, max: 152 });
    expect(byCode(zones, "Z2")).toMatchObject({ min: 153, max: 161 });
    expect(byCode(zones, "Q")).toMatchObject({ min: 162, max: 174 });
    expect(byCode(zones, "I")).toMatchObject({ min: 175, max: null });
    expect(byCode(zones, "THM")).toBeUndefined();
  });

  it("granice bez luk: każde tętno od E do I trafia do strefy (LTHR 140–200)", () => {
    for (let lthr = 140; lthr <= 200; lthr++) {
      const zones = hrZonesFromLthr(lthr);
      const chain = ["E", "Z2", "Q", "I"].map((code) => byCode(zones, code)!);
      for (let k = 1; k < chain.length; k++) expect(chain[k]!.min).toBe(chain[k - 1]!.max! + 1);
      expect(byCode(zones, "L")?.max).toBe(byCode(zones, "E")?.max);
    }
  });
});

describe("hrZonesFromLab", () => {
  it("easy do LT1, Z2 między LT1 a progiem", () => {
    const zones = hrZonesFromLab({ lt1: 150, lt2: 178 });
    expect(byCode(zones, "E")).toMatchObject({ max: 150, source: "lab" });
    expect(byCode(zones, "Z2")).toMatchObject({ min: 151, max: 168 });
    expect(byCode(zones, "Q")).toMatchObject({ min: 169, max: 182, source: "lab" });
  });
});

describe("resolveHrZones", () => {
  it("badanie ma pierwszeństwo przed LTHR i HRmax; brakujące strefy z HRmax", () => {
    const set = resolveHrZones({ hrmax: 200, lthr: 175, lab: { lt1: 150, lt2: 178 } })!;
    expect(set.source).toBe("lab");
    expect(byCode(set.zones, "E")?.max).toBe(150);
    expect(byCode(set.zones, "THM")?.source).toBe("hrmax");
    expect(set.zones.map((z) => z.code)).toEqual(["E", "L", "Z2", "Q", "THM", "T10K", "T5K", "I"]);
  });

  it("LTHR przed HRmax", () => {
    expect(resolveHrZones({ hrmax: 200, lthr: 175 })?.source).toBe("lthr");
  });

  it("odrzuca LT1 ≥ LT2 i spada do kolejnego źródła", () => {
    expect(resolveHrZones({ hrmax: 200, lab: { lt1: 180, lt2: 170 } })?.source).toBe("hrmax");
  });

  it("bez danych → null", () => {
    expect(resolveHrZones({})).toBeNull();
  });
});

describe("karvonenZones", () => {
  it("HRmax 190, spoczynek 50: 60% rezerwy = 134, strefy bez luk", () => {
    const zones = karvonenZones(190, 50)!;
    expect(zones.map((z) => [z.min, z.max])).toEqual([
      [120, 133],
      [134, 147],
      [148, 161],
      [162, 175],
      [176, 190],
    ]);
    expect(zones.map((z) => z.zone)).toEqual([1, 2, 3, 4, 5]);
  });

  it("odrzuca spoczynek ≥ HRmax i niepoprawne liczby", () => {
    expect(karvonenZones(150, 150)).toBeNull();
    expect(karvonenZones(150, 160)).toBeNull();
    expect(karvonenZones(0, 50)).toBeNull();
    expect(karvonenZones(190, Number.NaN)).toBeNull();
  });
});

describe("five zones copied from a lab report", () => {
  // Made-up report: 110–130, 130–150, 150–165, 165–178, 178–190.
  const report: HrReportLimits = [110, 130, 150, 165, 178, 190];

  it("a shared limit belongs to the lower zone; no gaps, no overlaps", () => {
    expect(hrReportZones(report)).toEqual([
      { zone: 1, min: 110, max: 130 },
      { zone: 2, min: 131, max: 150 },
      { zone: 3, min: 151, max: 165 },
      { zone: 4, min: 166, max: 178 },
      { zone: 5, min: 179, max: 190 },
    ]);
    for (let hr = 110; hr <= 190; hr++) expect(hrReportZones(report).filter((z) => hr >= z.min && hr <= z.max)).toHaveLength(1);
  });

  it("wins over LT1/LT2, LTHR and HRmax: 1–2 → E/L, 3 → Z2, 4 → Q, 5 → I; race paces stay calculated from HRmax", () => {
    const set = resolveHrZones({ hrmax: 200, lthr: 175, lab: { lt1: 145, lt2: 180 }, report })!;
    expect(set.source).toBe("lab");
    expect(set.report).toEqual(report);
    expect(byCode(set.zones, "E")).toEqual({ code: "E", min: 110, max: 150, source: "lab" });
    expect(byCode(set.zones, "L")).toEqual({ code: "L", min: 110, max: 150, source: "lab" });
    expect(byCode(set.zones, "Z2")).toEqual({ code: "Z2", min: 151, max: 165, source: "lab" });
    expect(byCode(set.zones, "Q")).toEqual({ code: "Q", min: 166, max: 178, source: "lab" });
    expect(byCode(set.zones, "I")).toEqual({ code: "I", min: 179, max: 190, source: "lab" });
    // 90–95% of 200
    expect(byCode(set.zones, "T10K")).toEqual({ code: "T10K", min: 180, max: 190, source: "hrmax" });
    expect(set.zones.map((z) => z.code)).toEqual(["E", "L", "Z2", "Q", "THM", "T10K", "T5K", "I"]);
  });

  it("works alone, without HRmax or thresholds", () => {
    expect(resolveHrZones({ report })!.zones.map((z) => z.code)).toEqual(["E", "L", "Z2", "Q", "I"]);
  });

  it("the threshold band ends where the report ends it, not at 102% of LT2", () => {
    // LT2 178: Friel would give 95–102% = 169–182; the report says 166–178.
    expect(hrBands(resolveHrZones({ lab: { lt1: 150, lt2: 178 } }))![2]).toEqual({ code: "threshold", min: 169, max: 182 });
    expect(hrBands(resolveHrZones({ lab: { lt1: 150, lt2: 178 }, report }))).toEqual([
      { code: "easy", min: null, max: 150 },
      { code: "steady", min: 151, max: 165 },
      { code: "threshold", min: 166, max: 178 },
      { code: "hard", min: 179, max: null },
    ]);
  });

  it("without report limits the result has no `report` key and is what it was", () => {
    const before = resolveHrZones({ hrmax: 200, lab: { lt1: 150, lt2: 178 } });
    expect(before).not.toHaveProperty("report");
    expect(resolveHrZones({ hrmax: 200, lab: { lt1: 150, lt2: 178 }, report: null })).toEqual(before);
    expect(resolveHrZones({ hrmax: 200, lab: { lt1: 150, lt2: 178 }, report: [110, 130, 130, 165, 178, 190] })).toEqual(before);
  });

  it("validation: empty, incomplete, out of range, not increasing", () => {
    expect(checkHrReportLimits([null, null, null, null, null, null])).toEqual({ kind: "empty" });
    expect(checkHrReportLimits([...report])).toEqual({ kind: "ok", limits: report });
    expect(checkHrReportLimits([110, 130, null, 165, 178, 190])).toEqual({ kind: "error", errors: [null, null, "missing", null, null, null] });
    expect(checkHrReportLimits([59, 130, NaN, 165.5, 178, 241])).toEqual({ kind: "error", errors: ["range", null, "range", "range", null, "range"] });
    expect(checkHrReportLimits([110, 130, 130, 165, 160, 190])).toEqual({ kind: "error", errors: [null, null, "order", null, "order", null] });
  });

  it("reads stored JSON carefully: anything malformed → null", () => {
    expect(readHrReportLimits({ source: "lab", zones: [], report: [...report] })).toEqual(report);
    for (const bad of [null, undefined, "x", [], {}, { report: "110" }, { report: [110, 130] }, { report: [110, 130, 150, 165, 178, "190"] }, { report: [110, 130, 150, 150, 178, 190] }, { report: [...report, 200] }]) {
      expect(readHrReportLimits(bad)).toBeNull();
    }
  });

  it("athlete zones, version source, day limit and heart-rate targets on the watch use the report", () => {
    const input = { t10k: 270, hrmax: 200, lt1: 145, lt2: 180, hrReport: report };
    const zones = athleteZones(input).hr!.zones;
    expect(zoneSourceOf({ hrReport: report })).toBe("lab_test");
    expect(dayHrLimit("E1", zones)).toBe(150);
    const workout = workoutFromPlanDay({ unitCode: "P1", title: "3×2 km", distanceKm: 12, t10k: 270, level: "C", target: "hr", hrZones: zones })!;
    expect(JSON.stringify(workout)).toContain('"type":"hr","low":166,"high":178');
  });
});
