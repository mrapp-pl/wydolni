import { describe, expect, it } from "vitest";
import { CATALOG, catalogMetaDescription, getUnit, isRotatedUnit, neighborUnits, META_DESCRIPTION_MAX, unitPaces, unitsFor } from "./catalog";
import { formatPace } from "./time";

describe("CATALOG", () => {
  it("70 jednostek z unikalnymi kodami, po 10 w każdej kategorii", () => {
    expect(CATALOG).toHaveLength(70);
    expect(new Set(CATALOG.map((u) => u.code)).size).toBe(70);
    for (const category of ["E", "P", "V", "S", "K", "D", "G"]) {
      expect(CATALOG.filter((u) => u.category === category)).toHaveLength(10);
    }
  });

  it("odpersonalizowany: bez temp m:ss, tętna i dat w tekstach", () => {
    for (const u of CATALOG) {
      // przerwy (recovery) mogą mieć czas typu 2:30, tempa nie
      const text = `${u.name} ${u.intensity} ${u.description}`;
      expect(text).not.toMatch(/\b\d:\d\d\b/); // tempo typu 4:05
      expect(text).not.toMatch(/\bHR\b|\bbpm\b/i);
      expect(text).not.toMatch(/\b\d{1,2}\.\d{2}\b/); // data typu 24.08
    }
  });

  it("poziomy wg listy unikania", () => {
    expect(getUnit("V1")?.levels).toEqual(["B", "C"]);
    expect(getUnit("S4")?.levels).toEqual(["C"]);
    expect(getUnit("S1")?.levels).toEqual(["B", "C"]);
    expect(getUnit("K5")?.levels).toEqual(["B", "C"]);
    expect(getUnit("D4")?.levels).toEqual(["B", "C"]);
    expect(getUnit("E1")?.levels).toEqual(["A", "B", "C"]);
  });

  it("akcenty, długie i wstawki", () => {
    expect(getUnit("P4")).toMatchObject({ quality: true, long: false });
    expect(getUnit("P10")?.quality).toBe(false);
    expect(getUnit("D5")).toMatchObject({ long: true, insert: true, quality: false });
    expect(getUnit("D1")?.insert).toBe(false);
    expect(getUnit("K1")?.quality).toBe(false);
    expect(getUnit("K9")?.quality).toBe(true);
  });
});

describe("unitsFor", () => {
  it("filtruje po fazie, poziomie i kategorii", () => {
    const taper = unitsFor({ phase: "T" }).map((u) => u.code);
    expect(taper).toContain("K10");
    expect(taper).not.toContain("P4");
    expect(unitsFor({ level: "A", category: "V" })).toHaveLength(0);
  });
});

describe("isRotatedUnit", () => {
  it("easy i zwykłe długie nie podlegają rotacji", () => {
    expect(isRotatedUnit(getUnit("E1")!)).toBe(false);
    expect(isRotatedUnit(getUnit("D1")!)).toBe(false);
    expect(isRotatedUnit(getUnit("D7")!)).toBe(true);
    expect(isRotatedUnit(getUnit("P10")!)).toBe(true);
    expect(isRotatedUnit(getUnit("K1")!)).toBe(false);
  });
});

describe("unitPaces", () => {
  it("S1 w tempie T10K, D5 w L i THM", () => {
    expect(formatPace(unitPaces(getUnit("S1")!, 232.2).T10K!.fast)).toBe("3:52");
    expect(Object.keys(unitPaces(getUnit("D5")!, 232.2))).toEqual(["L", "THM"]);
  });
});

describe("catalogMetaDescription", () => {
  const suffix = "Cel, kiedy stosować i przykładowe tempa dla trzech poziomów.";
  it("every catalog unit gets a 70–160 character description without cut-off words", () => {
    for (const unit of CATALOG) {
      const d = catalogMetaDescription(unit, suffix);
      expect(d.length, unit.code).toBeGreaterThanOrEqual(70);
      expect(d.length, unit.code).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
      expect(d.startsWith(`${unit.name} (${unit.code})`), unit.code).toBe(true);
    }
  });
  it("keeps the suffix when everything fits, drops it first otherwise", () => {
    const short = { name: "Easy", code: "E1", description: "Spokojny bieg." };
    expect(catalogMetaDescription(short, suffix)).toContain(suffix);
    const long = { name: "X", code: "X1", description: "słowo ".repeat(40) };
    const d = catalogMetaDescription(long, suffix);
    expect(d).not.toContain(suffix);
    expect(d.endsWith("…")).toBe(true);
  });
});

describe("neighborUnits", () => {
  it("pierwsza jednostka bez poprzedniej, ostatnia bez następnej", () => {
    const first = CATALOG[0]!;
    const last = CATALOG[CATALOG.length - 1]!;
    expect(neighborUnits(first.code)).toEqual({ prev: null, next: CATALOG[1] });
    expect(neighborUnits(last.code)).toEqual({ prev: CATALOG[CATALOG.length - 2], next: null });
  });
  it("środkowa ma oboje, nieznany kod — żadnego", () => {
    const n = neighborUnits(CATALOG[5]!.code);
    expect(n.prev).toBe(CATALOG[4]);
    expect(n.next).toBe(CATALOG[6]);
    expect(neighborUnits("XXX")).toEqual({ prev: null, next: null });
  });
});
