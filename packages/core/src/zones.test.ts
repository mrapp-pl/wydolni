import { describe, expect, it } from "vitest";
import { hrZonesFromHrmax, hrZonesFromLab, hrZonesFromLthr, karvonenZones, resolveHrZones } from "./zones";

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
